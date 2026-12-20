'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { recordAudit } from '@/server/audit/log';
import { invalidateProfile } from '@/server/profile/cache';
import { uploadMedia } from '@/server/media/service';
import { FileValidationError } from '@/server/files/validation';
import { requireTenantContext, TenantAccessError, tenantScope } from '@/server/tenancy/context';
import { isSectionStyle, readDeviceSectionStyles, readSectionBannerPosition, SECTION_DEVICES } from '@/templates/street-food/sabah/section-layout';
import { categoryNavigationFromForm } from '@/templates/street-food/sabah/category-navigation';
import { categoryKey, planFromForm } from '@/templates/street-food/sabah/section-plan';
import { collectionsFromForm } from '@/templates/street-food/sabah/collections';
import { saveStorefrontConfig } from './storefront';
import type { ActionState } from './actions';

function refresh(businessId: string, publicId: string) {
  invalidateProfile(publicId);
  revalidatePath(`/m/${publicId}`, 'layout');
  revalidatePath(`/admin/businesses/${businessId}/sections`);
  revalidatePath(`/admin/businesses/${businessId}/menus`);
  revalidatePath(`/admin/businesses/${businessId}/design`);
  revalidatePath(`/admin/preview/${businessId}`);
}

export async function saveCollectionsAction(businessId: string, _previous: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!data.has('collectionSettings')) return {error: 'Missing section settings'};
  try {
    const sectionPlan = planFromForm(data);
    const invalid = {error:'تحقق من الأقسام والأطباق وأعد المحاولة · Check sections and dishes and try again'};
    if (data.has('sectionPlan') && data.get('sectionPlan') !== 'null' && !sectionPlan) return invalid;
    if (sectionPlan) {
      const context = await requireTenantContext(user, businessId, 'MANAGER');
      const sections = await prisma.menuCategory.findMany({
        where: tenantScope(context),
        select: {key:true, menu:{select:{key:true}}, items:{select:{itemCode:true}}},
      });
      const allowed = new Set(sections.map(c=>categoryKey(c.menu.key,c.key)));
      const codes = new Set(sections.flatMap(c=>c.items.map(i=>i.itemCode)));
      if (sectionPlan.some(row=>(row.id.startsWith('cat:')&&!allowed.has(row.id)) ||
        row.dishes?.some(code=>!codes.has(code)))) return invalid;
    }
    const business = await saveStorefrontConfig(user, businessId, {
      ...collectionsFromForm(data), ...(data.has('sectionPlan') ? {sectionPlan} : {}),
    });
    refresh(business.id, business.publicId);
    return {ok:true, message:'تم نشر ترتيب الأقسام وأطباقها · Sections published'};
  } catch (error) {
    if (error instanceof TenantAccessError) return {error:'Not found or access denied'};
    throw error;
  }
}

export async function saveCategoryNavigationAction(businessId: string, _previous: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    const business = await saveStorefrontConfig(user, businessId, { categoryNavigation: categoryNavigationFromForm(data) });
    refresh(business.id, business.publicId);
    return { ok: true, message: 'تم نشر طريقة تصفح الأقسام · Category navigation published' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

export async function saveSectionLayoutAction(businessId: string, categoryId: string, _previous: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  const style = data.get('displayStyle');
  if (!isSectionStyle(style)) return { error: 'Invalid layout' };
  try {
    const context = await requireTenantContext(user, businessId, 'EDITOR');
    const where = { id: categoryId, ...tenantScope(context) };
    const category = await prisma.menuCategory.findFirst({ where, select: { id: true, business: { select: { publicId: true } } } });
    if (!category) return { error: 'Category not found' };
    const deviceStyles = readDeviceSectionStyles({...Object.fromEntries(SECTION_DEVICES.map(device => [device, data.get(device)])), photoShape:data.get('photoShape')});
    const result = await prisma.menuCategory.updateMany({ where, data: { displayStyle: style, deviceStyles } });
    if (!result.count) return { error: 'Category not found' };
    await recordAudit({ action: 'category.display_style_updated', entity: 'menu_category', entityId: category.id, businessId, userId: user.id, metadata: { displayStyle: style, deviceStyles } });
    refresh(businessId, category.business.publicId);
    return { ok: true, message: 'تم نشر شكل الأصناف · Section layout published' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied' };
    throw error;
  }
}

export async function saveSectionBannerAction(businessId: string, categoryId: string, _previous: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    const context = await requireTenantContext(user, businessId, 'EDITOR');
    const where = { id: categoryId, ...tenantScope(context) };
    const category = await prisma.menuCategory.findFirst({ where, select: { id: true, business: { select: { publicId: true } } } });
    if (!category) return { error: 'Category not found' };
    const position = readSectionBannerPosition(data.get('position'));
    let mediaId = String(data.get('mediaId') ?? '') || null;
    const file = data.get('file');
    if (file instanceof File && file.size > 0) {
      const media = await uploadMedia(user, businessId, {
        kind: 'GALLERY',
        upload: { fileName: file.name, declaredContentType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) },
      });
      mediaId = media.id;
    }
    if (mediaId && !await prisma.media.findFirst({ where: { id: mediaId, ...tenantScope(context) }, select: { id: true } })) {
      return { error: 'Image not found in this restaurant' };
    }
    const result = await prisma.menuCategory.updateMany({ where, data: { sectionBannerMediaId: mediaId, sectionBannerPosition: position } });
    if (!result.count) return { error: 'Category not found; uploaded image remains in the library' };
    await recordAudit({ action: 'file.updated', entity: 'menu_category', entityId: category.id, businessId, userId: user.id, metadata: { sectionBannerMediaId: mediaId, sectionBannerPosition: position } });
    refresh(businessId, category.business.publicId);
    return { ok: true, message: 'تم حفظ بانر القسم · Section banner saved' };
  } catch (error) {
    if (error instanceof TenantAccessError || error instanceof FileValidationError) return { error: error.message };
    throw error;
  }
}
