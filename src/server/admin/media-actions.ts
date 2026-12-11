'use server';

import { revalidatePath } from 'next/cache';
import { recordAudit } from '@/server/audit/log';
import { prisma } from '@/server/db/client';
import { requireTenantContext, tenantScope } from '@/server/tenancy/context';
import { z } from 'zod';
import { requireUser } from '@/server/auth/current-user';
import { invalidateProfile } from '@/server/profile/cache';
import { TenantAccessError } from '@/server/tenancy/context';
import { FileValidationError } from '@/server/files/validation';
import {
  addMediaByUrl,
  assignMedia,
  backfillDerivatives,
  deleteMedia,
  MediaInUseError,
  setAltText,
  setFocalPoint,
  uploadMedia,
  type AssignTarget,
} from '@/server/media/service';
import { FOCAL_PRESETS, normaliseFocal } from '@/server/media/derivatives';
import { formDataToObject } from './validation';
import type { ActionState } from './actions';
import { addHeroBanner } from './hero-banners';
import { ValidationError } from './business-service';

const uploadSchema = z.object({
  kind: z.enum(['LOGO', 'ITEM_IMAGE', 'CATEGORY_IMAGE', 'OFFER_IMAGE', 'GALLERY', 'OG_IMAGE']),
  altAr: z.string().trim().max(300).optional().transform((value) => value || null),
  altEn: z.string().trim().max(300).optional().transform((value) => value || null),
  width: z.coerce.number().int().min(0).max(20000).optional(),
  height: z.coerce.number().int().min(0).max(20000).optional(),
});

const assignSchema = z.object({
  mediaId: z.string().trim().max(64).optional().transform((value) => value || null),
  targetType: z.enum(['business-logo', 'business-og', 'item', 'category', 'offer']),
  targetKey: z.string().trim().max(64).optional().default(''),
});

export async function uploadMediaAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const parsed = uploadSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose an image' };

  try {
    await uploadMedia(user, businessId, {
      kind: parsed.data.kind,
      altAr: parsed.data.altAr,
      altEn: parsed.data.altEn,
      width: parsed.data.width ?? null,
      height: parsed.data.height ?? null,
      upload: {
        fileName: file.name,
        declaredContentType: file.type || 'application/octet-stream',
        bytes: new Uint8Array(await file.arrayBuffer()),
      },
    });

    revalidatePath(`/admin/businesses/${businessId}/media`);
    revalidatePath(`/admin/build/${businessId}`, 'layout');
    invalidateProfile(publicId);

    return { ok: true, message: 'Image uploaded' };
  } catch (error) {
    if (error instanceof FileValidationError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

export async function uploadCategoryCoverAction(businessId: string, publicId: string, _previous: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  const file = data.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a cover image' };

  try {
    const context = await requireTenantContext(user, businessId, 'EDITOR');
    const where = { id: String(data.get('categoryId') ?? ''), ...tenantScope(context) };
    if (!await prisma.menuCategory.findFirst({ where, select: { id: true } })) {
      return { error: 'Category not found' };
    }
    const media = await uploadMedia(user, businessId, {
      kind: 'CATEGORY_IMAGE',
      upload: { fileName: file.name, declaredContentType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) },
    });
    const changed = await prisma.menuCategory.updateMany({ where, data: { imageMediaId: media.id } });
    if (!changed.count) return { error: 'Category was removed. The uploaded image remains in the library.' };
    await recordAudit({ action: 'file.updated', entity: 'menu_category', entityId: where.id, businessId, userId: user.id, metadata: { mediaId: media.id } });
    revalidatePath(`/admin/businesses/${businessId}`, 'layout');
    revalidatePath(`/m/${publicId}`, 'layout');
    invalidateProfile(publicId);
    return { ok: true, message: 'Category cover published' };
  } catch (error) {
    if (error instanceof FileValidationError || error instanceof TenantAccessError) return { error: error.message };
    throw error;
  }
}

const linkSchema = uploadSchema.extend({
  url: z.string().trim().min(1).max(2048),
});

/**
 * Registers an image hosted elsewhere.
 *
 * The counterpart to `uploadMediaAction` for restaurants whose photography
 * already lives on a CDN. It shares the same validation shape and the same
 * revalidation, so an image arrives on the public profile identically however
 * it was added.
 */
export async function linkMediaAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const parsed = linkSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  try {
    const { deduplicated } = await addMediaByUrl(user, businessId, {
      url: parsed.data.url,
      kind: parsed.data.kind,
      altAr: parsed.data.altAr,
      altEn: parsed.data.altEn,
      width: parsed.data.width ?? null,
      height: parsed.data.height ?? null,
    });

    revalidatePath(`/admin/businesses/${businessId}/media`);
    revalidatePath(`/admin/build/${businessId}`, 'layout');
    invalidateProfile(publicId);

    return {
      ok: true,
      message: deduplicated ? 'That URL was already in the library — updated it' : 'Image added',
    };
  } catch (error) {
    if (error instanceof FileValidationError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

export async function assignMediaAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const parsed = assignSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };

  const { mediaId, targetType, targetKey } = parsed.data;

  if (targetType !== 'business-logo' && targetType !== 'business-og' && !targetKey) {
    return { error: 'Choose what to assign the image to' };
  }

  const target: AssignTarget =
    targetType === 'business-logo'
      ? { type: 'business-logo' }
      : targetType === 'business-og'
        ? { type: 'business-og' }
        : targetType === 'item'
          ? { type: 'item', itemCode: targetKey.toUpperCase() }
          : targetType === 'category'
            ? { type: 'category', categoryKey: targetKey.toLowerCase() }
            : { type: 'offer', offerKey: targetKey.toLowerCase() };

  try {
    await assignMedia(user, businessId, mediaId, target);

    revalidatePath(`/admin/businesses/${businessId}/media`);
    revalidatePath(`/admin/businesses/${businessId}/menus`);
    revalidatePath(`/admin/build/${businessId}`, 'layout');
    revalidatePath(`/admin/preview/${businessId}`);
    revalidatePath(`/m/${publicId}`);
    invalidateProfile(publicId);

    return { ok: true, message: mediaId ? 'Image assigned' : 'Image cleared' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

export async function deleteMediaAction(
  businessId: string,
  mediaId: string,
  publicId: string,
): Promise<ActionState> {
  const user = await requireUser();

  try {
    await deleteMedia(user, businessId, mediaId);

    revalidatePath(`/admin/businesses/${businessId}/media`);
    revalidatePath(`/m/${publicId}`);
    invalidateProfile(publicId);

    return { ok: true, message: 'Image removed, and every reference to it cleared' };
  } catch (error) {
    if (error instanceof MediaInUseError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

/** Form-shaped delete for the photos step: the photo id arrives in the form. */
export async function deleteMediaFormAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const mediaId = String(formData.get('mediaId') ?? '');
  if (!mediaId) return { error: 'Choose a photo to delete' };

  const result = await deleteMediaAction(businessId, mediaId, publicId);
  revalidatePath(`/admin/build/${businessId}`, 'layout');
  revalidatePath(`/admin/preview/${businessId}`);
  return result.ok ? { ok: true, message: 'Photo deleted' } : result;
}

/**
 * Media Studio actions (master spec §46, §47, §49, §50).
 *
 * Focal point and alt text are the two things about an image that only a
 * person can decide: where the subject is, and what it says. Everything else
 * — sizes, formats, quality assessment — the platform works out itself.
 */

export async function setFocalPointAction(
  businessId: string,
  publicId: string,
  mediaId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const preset = formData.get('preset');
  const focal =
    typeof preset === 'string' && preset === 'clear'
      ? null
      : typeof preset === 'string' && preset in FOCAL_PRESETS
        ? FOCAL_PRESETS[preset]!
        : normaliseFocal(formData.get('focalX'), formData.get('focalY'));

  try {
    await setFocalPoint(user, businessId, mediaId, focal);
    revalidatePath(`/admin/businesses/${businessId}/media`);
    invalidateProfile(publicId);
    return {
      ok: true,
      message: focal ? 'Focal point set. Every template crops around it now.' : 'Focal point cleared',
    };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found' };
    console.error('[admin] focal point failed', error);
    return { error: 'Something went wrong' };
  }
}

export async function setAltTextAction(
  businessId: string,
  publicId: string,
  mediaId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();

  const read = (name: string) => {
    const value = formData.get(name);
    return typeof value === 'string' ? value : null;
  };

  try {
    await setAltText(user, businessId, mediaId, { ar: read('altAr'), en: read('altEn') });
    revalidatePath(`/admin/businesses/${businessId}/media`);
    invalidateProfile(publicId);
    return { ok: true, message: 'Alt text saved' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found' };
    console.error('[admin] alt text failed', error);
    return { error: 'Something went wrong' };
  }
}

export async function backfillDerivativesAction(
  businessId: string,
  publicId: string,
): Promise<ActionState> {
  const user = await requireUser();

  try {
    const { processed, remaining } = await backfillDerivatives(user, businessId);
    revalidatePath(`/admin/businesses/${businessId}/media`);
    invalidateProfile(publicId);

    return {
      ok: true,
      message:
        processed === 0 && remaining === 0
          ? 'Every image already has smaller versions.'
          : `Optimised ${processed} image${processed === 1 ? '' : 's'}${remaining > 0 ? `, ${remaining} still to do — run it again.` : '.'}`,
    };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found' };
    console.error('[admin] backfill failed', error);
    return { error: 'Something went wrong' };
  }
}

/**
 * One photo from the bulk uploader: stored (as WebP, with phone-sized copies)
 * and, when a dish is given, set as that dish's photo. The uploader calls
 * this once per file so a slow connection never sends one huge request.
 */
export async function uploadDishPhotoAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose an image' };
  const itemCode = String(formData.get('itemCode') ?? '').trim().toUpperCase();
  const altAr = String(formData.get('altAr') ?? '').trim().slice(0, 300) || null;

  try {
    const media = await uploadMedia(user, businessId, {
      kind: 'ITEM_IMAGE',
      altAr,
      altEn: null,
      width: null,
      height: null,
      upload: {
        fileName: file.name,
        declaredContentType: file.type || 'application/octet-stream',
        bytes: new Uint8Array(await file.arrayBuffer()),
      },
    });
    if (itemCode) await assignMedia(user, businessId, media.id, { type: 'item', itemCode });

    revalidatePath(`/admin/businesses/${businessId}/media`);
    revalidatePath(`/admin/build/${businessId}`, 'layout');
    revalidatePath(`/m/${publicId}`);
    invalidateProfile(publicId);
    return { ok: true, message: itemCode ? 'Photo set' : 'Photo added to the library' };
  } catch (error) {
    if (error instanceof FileValidationError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

/**
 * The dish editor's "position" control: where the photo is cropped around.
 * The photo itself is never changed; every frame shape crops around this
 * point. It belongs to the photo, so a photo shared by two dishes shares it.
 */
export async function setDishFocalAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const mediaId = String(formData.get('mediaId') ?? '');
  const focal = formData.get('reset') ? null : normaliseFocal(formData.get('focalX'), formData.get('focalY'));

  try {
    await setFocalPoint(user, businessId, mediaId, focal);
    revalidatePath(`/admin/build/${businessId}`, 'layout');
    revalidatePath(`/m/${publicId}`);
    invalidateProfile(publicId);
    return { ok: true, message: focal ? 'Position saved' : 'Position reset to the centre' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

/** A new photo, uploaded straight into the hero banners (and the library). */
export async function uploadHeroBannerAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose an image' };

  try {
    const media = await uploadMedia(user, businessId, {
      kind: 'GALLERY',
      altAr: null,
      altEn: null,
      width: null,
      height: null,
      upload: {
        fileName: file.name,
        declaredContentType: file.type || 'application/octet-stream',
        bytes: new Uint8Array(await file.arrayBuffer()),
      },
    });
    await addHeroBanner(user, businessId, media.id);
    revalidatePath(`/admin/build/${businessId}`, 'layout');
    revalidatePath(`/admin/businesses/${businessId}/banners`);
    revalidatePath(`/m/${publicId}`);
    invalidateProfile(publicId);
    return { ok: true, message: 'Banner added' };
  } catch (error) {
    if (error instanceof FileValidationError) return { error: error.message };
    if (error instanceof ValidationError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}
