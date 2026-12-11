'use server';

import { duplicateMenu } from './structure-service';
import { moveDishes, reorderSections } from '@/server/menu-manage/service';
import { prisma } from '@/server/db/client';
import { requireTenantContext } from '@/server/tenancy/context';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { invalidateProfile } from '@/server/profile/cache';
import { TenantAccessError } from '@/server/tenancy/context';
import { workingHoursFromForm } from '@/server/business/hours';
import {
  applyDiscountToMany,
  saveOffersSettings,
  saveDiscount,
  setDiscountEnabled,
  type DiscountForm,
} from './discounts';
import {
  deleteModifierGroup,
  saveOptionGroup,
  duplicateOptionGroup,
  type OptionGroupForm,
  setItemModifiers,
} from '@/server/menu-studio/modifiers';
import {
  ValidationError,
  createBranch,
  createBusiness,
  createCategory,
  createMenu,
  deleteBranch,
  deleteCategory,
  setCategoryArchived,
  deleteItem,
  publishMenu,
  updateBrand,
  updateBranch,
  updateBusiness,
  updateCategory,
  updateMenu,
  restoreMenuVersion,
  updateTemplate,
  updateWorkingHours,
  upsertItem,
  setItemUpsell,
  setCategoryStyles,
  setCategoryRoles,
  setAutoUpsell,
  renameCategory,
  itemFormValues,
  itemIdByCode,
  newItemCode,
} from './business-service';
import { duplicateItem, move } from './structure-service';
import {
  addHeroBanner,
  deleteHeroBanner,
  moveHeroBanner,
  setHeroInterval,
  updateHeroBanner,
} from './hero-banners';
import {
  branchSchema,
  brandSchema,
  businessSchema,
  categorySchema,
  categoryCreateSchema,
  formDataToObject,
  itemSchema,
  menuSchema,
  templateSelectionSchema,
} from './validation';

/**
 * Server actions for the admin UI.
 *
 * These are thin on purpose: parse the form, call the service, revalidate the
 * affected paths. Authorization lives in the service, so a caller cannot skip
 * it by invoking an action directly, and the parsing lives in the schemas, so
 * no action interprets raw form values itself.
 *
 * Every action returns a discriminated result rather than throwing at the UI,
 * because a thrown error in a form submission is a blank page for the operator.
 */

export interface ActionState {
  ok?: boolean;
  error?: string;
  message?: string;
}

/**
 * Wraps a service call, turning the two expected failure kinds into operator
 * text and letting anything unexpected propagate to the error boundary.
 */
async function run(work: () => Promise<string | void>): Promise<ActionState> {
  try {
    const message = await work();
    return { ok: true, message: message ?? undefined };
  } catch (error) {
    if (error instanceof ValidationError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

/**
 * Refreshes admin views and evicts the business's cached public profile.
 *
 * Over-calling is the safe direction: invalidation is cheap, and a stale price
 * on a customer's menu is not (§114).
 */
function revalidateBusiness(businessId: string, publicId?: string) {
  revalidatePath(`/admin/businesses/${businessId}`, 'layout');
  revalidatePath('/admin/businesses');
  revalidatePath('/admin');
  // The guided builder is another view of the same business, and its live
  // preview is only honest if a write here refreshes it too.
  revalidatePath(`/admin/build/${businessId}`, 'layout');
  revalidatePath(`/admin/preview/${businessId}`);

  if (publicId) {
    revalidatePath(`/m/${publicId}`, 'layout');
    invalidateProfile(publicId);
  }
}

export async function archiveRestaurantAction(businessId: string, archive: boolean): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    const context = await requireTenantContext(user, businessId, 'MANAGER');
    const business = await prisma.$transaction(async (tx) => {
      const before = await tx.business.findUniqueOrThrow({
        where: { id: context.businessId }, select: { publicId: true, status: true },
      });
      const status = archive ? 'INACTIVE' : 'DRAFT';
      const changed = await tx.business.updateMany({
        where: { id: context.businessId, status: archive ? before.status : 'INACTIVE' },
        data: { status },
      });
      if (!changed.count || (!archive && before.status !== 'INACTIVE')) {
        throw new ValidationError('The restaurant status changed. Reload the list.');
      }
      await tx.auditLog.create({ data: {
        userId: user.id, businessId: context.businessId, action: 'business.status_changed',
        entity: 'business', entityId: context.businessId, metadata: { previous: before.status, status },
      } });
      return before;
    });
    revalidateBusiness(businessId, business.publicId);
    return archive ? 'Restaurant archived' : 'Restaurant restored as draft';
  });
}

export async function createBusinessAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = businessSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) {
    return { error: firstIssue(parsed.error.issues) };
  }

  let businessId: string | null = null;

  const result = await run(async () => {
    const business = await createBusiness(user, parsed.data);
    businessId = business.id;
    revalidateBusiness(business.id, business.publicId);
  });

  if (result.error) return result;

  // Redirect throws, so it must happen outside the try/catch in `run`.
  redirect(`/admin/businesses/${businessId}`);
}

export async function updateBusinessAction(
  businessId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = businessSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    const business = await updateBusiness(user, businessId, parsed.data);
    revalidateBusiness(businessId, business.publicId);
    return 'Business saved';
  });
}

export async function updateBrandAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = brandSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    await updateBrand(user, businessId, parsed.data);
    revalidateBusiness(businessId, publicId);
    return 'Brand saved — the QR and URL are unchanged';
  });
}

export async function updateTemplateAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = templateSelectionSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    await updateTemplate(user, businessId, parsed.data);
    revalidateBusiness(businessId, publicId);
    return 'Template applied — the QR and URL are unchanged';
  });
}

export async function createBranchAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = branchSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    const source = String(formData.get('sourceMenuId') ?? '');
    if (source) await duplicateMenu(user, businessId, source, parsed.data, formData.has('copyPreferences') ? {
      images: formData.get('copyImages') === 'on', modifiers: formData.get('copyModifiers') === 'on',
      channels: formData.get('copyChannels') === 'on', discounts: formData.get('copyDiscounts') === 'on',
    } : undefined);
    else await createBranch(user, businessId, parsed.data);
    revalidateBusiness(businessId, publicId);
    return 'Branch created';
  });
}

export async function updateBranchAction(
  businessId: string,
  branchId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = branchSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    await updateBranch(user, businessId, branchId, parsed.data);
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/locations/${businessId}/${branchId}`);
    return 'Branch saved';
  });
}

export async function deleteBranchAction(
  businessId: string,
  branchId: string,
  publicId: string,
): Promise<ActionState> {
  const user = await requireUser();

  return run(async () => {
    await deleteBranch(user, businessId, branchId);
    revalidateBusiness(businessId, publicId);
    return 'Branch removed';
  });
}

export async function createMenuAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = menuSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    await createMenu(user, businessId, parsed.data);
    revalidateBusiness(businessId, publicId);
    return 'Menu created';
  });
}

export async function updateMenuAction(
  businessId: string,
  menuId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = menuSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    await updateMenu(user, businessId, menuId, parsed.data);
    revalidateBusiness(businessId, publicId);
    return 'Menu saved';
  });
}

export async function publishMenuAction(
  businessId: string,
  menuId: string,
  publicId: string,
  branchId?: string,
): Promise<ActionState> {
  const user = await requireUser();

  return run(async () => {
    const version = await publishMenu(user, businessId, menuId, branchId);
    revalidateBusiness(businessId, publicId);
    if (branchId) revalidatePath(`/admin/locations/${businessId}/${branchId}`, 'layout');
    return `Published version ${version.version} — the same QR now serves it`;
  });
}

export async function createCategoryAction(
  businessId: string,
  menuId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = categoryCreateSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    await createCategory(user, businessId, menuId, parsed.data);
    revalidateBusiness(businessId, publicId);
    return 'Category created';
  });
}

export async function updateCategoryAction(
  businessId: string,
  categoryId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = categorySchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    await updateCategory(user, businessId, categoryId, parsed.data);
    revalidateBusiness(businessId, publicId);
    return 'Category saved';
  });
}

export async function reorderCategoriesAction(businessId: string, menuId: string, publicId: string, ids: string[]): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await reorderSections(user, businessId, menuId, ids);
    revalidateBusiness(businessId, publicId);
    return 'Category order saved';
  });
}

export async function moveCategoryDishesAction(businessId: string, publicId: string, _previous: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    const count = await moveDishes(user, businessId, data.getAll('itemId').map(String), String(data.get('targetId') ?? ''));
    revalidateBusiness(businessId, publicId);
    return `${count} dishes moved`;
  });
}

export async function archiveCategoryAction(businessId: string, categoryId: string, publicId: string, archive: boolean): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await setCategoryArchived(user, businessId, categoryId, archive);
    revalidateBusiness(businessId, publicId);
    return archive ? 'Category archived' : 'Category restored as hidden';
  });
}

export async function deleteCategoryAction(
  businessId: string,
  categoryId: string,
  publicId: string,
): Promise<ActionState> {
  const user = await requireUser();

  return run(async () => {
    await deleteCategory(user, businessId, categoryId);
    revalidateBusiness(businessId, publicId);
    return 'Category removed';
  });
}

export async function upsertItemAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = itemSchema.safeParse(formDataToObject(formData));

  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  return run(async () => {
    const result = await upsertItem(user, businessId, parsed.data);
    revalidateBusiness(businessId, publicId);
    return result.created ? 'Item created' : 'Item updated';
  });
}

export async function deleteItemAction(
  businessId: string,
  itemId: string,
  publicId: string,
): Promise<ActionState> {
  const user = await requireUser();

  return run(async () => {
    await deleteItem(user, businessId, itemId);
    revalidateBusiness(businessId, publicId);
    return 'Item removed';
  });
}

function firstIssue(issues: { path: PropertyKey[]; message: string }[]): string {
  const issue = issues[0];
  if (!issue) return 'Invalid input';

  const field = issue.path.join('.');
  return field ? `${field}: ${issue.message}` : issue.message;
}

/**
 * Saves opening hours for the business or one of its branches (§21, §74).
 *
 * The target arrives as a bound argument rather than a form field, so a
 * crafted payload cannot redirect the write at a different record; the branch
 * id is still scoped to the tenant inside the service.
 */
export async function updateWorkingHoursAction(
  businessId: string,
  target: { kind: 'business' } | { kind: 'branch'; branchId: string },
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const hours = workingHoursFromForm(formData);

  return run(async () => {
    const business = await updateWorkingHours(user, businessId, target, hours);
    revalidateBusiness(businessId, business.publicId);
    revalidatePath('/admin/locations', 'layout');
    return hours === null ? 'Opening hours cleared' : 'Opening hours saved';
  });
}

/**
 * Restores a published version (§85).
 *
 * MANAGER-level in the service, and confirmed in the UI: it replaces the
 * current draft content. What it does not touch is the QR, the public id or
 * the public URL — restoring content is exactly the kind of change GOALS I2
 * says must leave a printed code working.
 */
export async function restoreMenuVersionAction(
  businessId: string,
  publicId: string,
  menuId: string,
  versionId: string,
): Promise<ActionState> {
  const user = await requireUser();

  return run(async () => {
    const result = await restoreMenuVersion(user, businessId, menuId, versionId);
    revalidateBusiness(businessId, publicId);
    return `Restored version ${result.restoredFrom}, published as version ${result.version.version}`;
  });
}

/** Upsell for one dish: up to three suggested dishes and the "new" mark. */
export async function setUpsellAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const itemCode = String(formData.get('itemCode') ?? '');
  const pairsWith = formData
    .getAll('pairsWith')
    .map((value) => String(value))
    .filter(Boolean);
  const isNew = formData.get('isNew') === 'on';

  return run(async () => {
    await setItemUpsell(user, businessId, { itemCode, pairsWith, isNew });
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/upsell`);
    return 'Saved';
  });
}

/** Section layouts: every `style:<categoryId>` field on the form, saved at once. */
export async function setSectionStylesAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  // Every section row posts its layout; the "show" box is ticked only when the
  // section should be on the menu, so an absent box means hidden.
  const styles = Array.from(formData.entries())
    .filter(([name]) => name.startsWith('style:'))
    .map(([name, value]) => {
      const categoryId = name.slice('style:'.length);
      return { categoryId, style: String(value), visible: formData.has(`show:${categoryId}`) };
    });

  // A section's role for suggestions, when the form sends one: blank returns it to its names.
  const roles = Array.from(formData.entries())
    .filter(([name]) => name.startsWith('role:'))
    .map(([name, value]) => ({ categoryId: name.slice('role:'.length), role: String(value) || null }));

  return run(async () => {
    const changed = await setCategoryStyles(user, businessId, styles);
    if (roles.length > 0) await setCategoryRoles(user, businessId, roles);
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/sections`);
    return changed === 0 ? 'Nothing changed' : 'Saved';
  });
}

/** Options & add-ons: one group with its options and the dishes it is on. */
export async function saveOptionGroupAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  let form: OptionGroupForm;
  try {
    form = JSON.parse(String(formData.get('group') ?? '')) as OptionGroupForm;
  } catch {
    return { error: 'The form could not be read; reload the page and try again.' };
  }

  return run(async () => {
    await saveOptionGroup(user, businessId, form);
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/options`);
    return 'Saved';
  });
}

/** An independent copy of a shared group, on no dish yet. */
export async function duplicateOptionGroupAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await duplicateOptionGroup(user, businessId, String(formData.get('key') ?? ''));
    revalidatePath(`/admin/businesses/${businessId}/options`);
    return 'نُسخت المجموعة · Copied';
  });
}

export async function deleteOptionGroupAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await deleteModifierGroup(user, businessId, String(formData.get('key') ?? ''));
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/options`);
    return 'Deleted';
  });
}

/* -------------------------------------------------------------------------- */
/* Step 7, the builder                                                         */
/* -------------------------------------------------------------------------- */

/**
 * A dish from the builder. A new dish arrives without a code and gets one
 * from the server; an existing one keeps its own. The menu id pins the
 * section to the menu being edited.
 */
export async function saveDishAction(
  businessId: string,
  menuId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const raw = formDataToObject(formData);
  const isNew = !String(raw.itemCode ?? '').trim();
  // An existing dish keeps every field this form does not show.
  const stored = isNew ? null : await itemFormValues(user, businessId, String(raw.itemCode));
  const parsed = itemSchema.safeParse({ ...stored, ...raw, itemCode: isNew ? 'PENDING' : raw.itemCode, menuId });
  if (!parsed.success) return { error: firstIssue(parsed.error.issues) };

  // The discount panel posts its own fields in this same form. Read from the
  // form, not from `raw`: an unticked box is absent, and must mean "off".
  const discountRequested = formData.has('discountMode');

  return run(async () => {
    const itemCode = isNew ? await newItemCode(user, businessId) : parsed.data.itemCode;
    await upsertItem(user, businessId, { ...parsed.data, itemCode });
    // The option groups the form ticked. An empty tick list clears the dish's groups.
    if (formData.has('modifiersPresent')) {
      await setItemModifiers(user, businessId, itemCode, formData.getAll('modifierKeys').map(String));
    }
    if (discountRequested) {
      try {
        await saveDiscount(user, businessId, discountFromForm(formData, itemCode));
      } catch (error) {
        revalidateBusiness(businessId, publicId);
        if (error instanceof ValidationError) {
          // The dish itself is saved; the message says so, and shows as an error.
          throw new ValidationError(
            `${isNew ? 'The dish was added' : 'The dish was saved'}, but its discount was not: ${error.message}`,
          );
        }
        throw error;
      }
    }
    revalidateBusiness(businessId, publicId);
    return isNew ? 'Dish added' : 'Dish saved';
  });
}

/** The discount fields of a form, as the discount service reads them. */
function discountFromForm(formData: FormData, itemCode: string): DiscountForm {
  return {
    itemCode,
    enabled: formData.get('discountEnabled') === 'on',
    mode: String(formData.get('discountMode') ?? ''),
    value: String(formData.get('discountValue') ?? ''),
    startsAt: String(formData.get('discountStartsAt') ?? ''),
    endsAt: String(formData.get('discountEndsAt') ?? ''),
    branchKeys: formData.getAll('discountBranchKeys').map(String),
  };
}

/* -------------------------------------------------------------------------- */
/* Discounts page                                                              */
/* -------------------------------------------------------------------------- */

export async function setDiscountEnabledAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await setDiscountEnabled(user, businessId, String(formData.get('itemCode') ?? ''), formData.get('enabled') === 'true');
    revalidateBusiness(businessId, publicId);
    return 'Saved';
  });
}

export async function applyDiscountToManyAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    const count = await applyDiscountToMany(user, businessId, formData.getAll('itemCodes').map(String), {
      enabled: formData.get('enabled') === 'on',
      mode: String(formData.get('mode') ?? ''),
      value: String(formData.get('value') ?? ''),
      startsAt: String(formData.get('startsAt') ?? ''),
      endsAt: String(formData.get('endsAt') ?? ''),
      branchKeys: formData.getAll('branchKeys').map(String),
    });
    revalidateBusiness(businessId, publicId);
    return `Saved for ${count} ${count === 1 ? 'dish' : 'dishes'}`;
  });
}

export async function saveOffersSettingsAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    const order = String(formData.get('order') ?? '').split(',').map((code) => code.trim()).filter(Boolean);
    await saveOffersSettings(user, businessId, {
      sort: String(formData.get('sort') ?? ''),
      includesOptions: formData.get('includesOptions') === 'on',
      manualOrder: order,
    });
    revalidateBusiness(businessId, publicId);
    return 'Saved';
  });
}

export async function renameSectionAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await renameCategory(user, businessId, String(formData.get('categoryId') ?? ''), {
      nameAr: String(formData.get('nameAr') ?? ''),
      nameEn: String(formData.get('nameEn') ?? '') || null,
    });
    revalidateBusiness(businessId, publicId);
    return 'Section renamed';
  });
}

export async function moveSectionAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    const direction = formData.get('direction') === 'up' ? 'up' : 'down';
    await move(user, businessId, 'category', String(formData.get('categoryId') ?? ''), direction);
    revalidateBusiness(businessId, publicId);
    return 'Order updated';
  });
}

export async function deleteSectionAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await deleteCategory(user, businessId, String(formData.get('categoryId') ?? ''));
    revalidateBusiness(businessId, publicId);
    return 'Section deleted';
  });
}

export async function deleteDishAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await deleteItem(user, businessId, await itemIdByCode(user, businessId, String(formData.get('itemCode') ?? '')));
    revalidateBusiness(businessId, publicId);
    return 'Dish deleted';
  });
}

export async function duplicateDishAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    const copy = await duplicateItem(
      user,
      businessId,
      await itemIdByCode(user, businessId, String(formData.get('itemCode') ?? '')),
    );
    revalidateBusiness(businessId, publicId);
    return `Copied as “${copy.nameAr}” — hidden until you show it`;
  });
}

/* -------------------------------------------------------------------------- */
/* Step 6, hero banners                                                        */
/* -------------------------------------------------------------------------- */

const num = (value: FormDataEntryValue | null) => {
  const text = String(value ?? '').trim();
  return text === '' ? null : Number(text);
};

export async function addHeroBannerAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await addHeroBanner(user, businessId, String(formData.get('mediaId') ?? ''));
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/banners`);
    return 'Banner added';
  });
}

export async function saveHeroBannerAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const text = (name: string) => String(formData.get(name) ?? '');
  return run(async () => {
    await updateHeroBanner(user, businessId, text('id'), {
      headingAr: text('headingAr'),
      headingEn: text('headingEn'),
      subheadingAr: text('subheadingAr'),
      subheadingEn: text('subheadingEn'),
      ctaLabelAr: text('ctaLabelAr'),
      ctaLabelEn: text('ctaLabelEn'),
      ctaUrl: text('ctaUrl'),
      startsLocal: formData.has('startsLocal') ? text('startsLocal') : undefined,
      endsLocal: formData.has('endsLocal') ? text('endsLocal') : undefined,
      overlay: Number(text('overlay') || 0),
      isVisible: formData.get('isVisible') === 'on',
      focalX: num(formData.get('focalX')),
      focalY: num(formData.get('focalY')),
      mobileFocalX: num(formData.get('mobileFocalX')),
      mobileFocalY: num(formData.get('mobileFocalY')),
    });
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/banners`);
    return 'Banner saved';
  });
}

export async function moveHeroBannerAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const to = String(formData.get('to'));
  return run(async () => {
    await moveHeroBanner(user, businessId, String(formData.get('id') ?? ''), to === 'first' ? 'first' : to === 'up' ? 'up' : 'down');
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/banners`);
    return to === 'first' ? 'Now the main banner' : 'Order updated';
  });
}

export async function deleteHeroBannerAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await deleteHeroBanner(user, businessId, String(formData.get('id') ?? ''));
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/banners`);
    return 'Banner removed (the photo stays in the library)';
  });
}

export async function setHeroIntervalAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    await setHeroInterval(user, businessId, Number(formData.get('seconds')));
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/banners`);
    return 'Saved';
  });
}

/** Turns automatic suggestions on or off for the menu. */
export async function setAutoUpsellAction(
  businessId: string,
  publicId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  return run(async () => {
    const changed = await setAutoUpsell(user, businessId, formData.get('autoUpsell') === 'on');
    revalidateBusiness(businessId, publicId);
    revalidatePath(`/admin/businesses/${businessId}/upsell`);
    return changed ? 'Saved' : 'Nothing changed';
  });
}
