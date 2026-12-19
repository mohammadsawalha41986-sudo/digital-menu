'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import { invalidateProfile } from '@/server/profile/cache';
import { TenantAccessError } from '@/server/tenancy/context';
import { STOREFRONT_CONTROLS, readPromotionBannerAfter, readPromotionBannerSlots, readPageSectionOrder } from '@/templates/street-food/sabah/storefront-config';
import { heroBannerLayoutFromForm } from '@/templates/street-food/sabah/hero-banner-layout';
import { categoryNavigationFromForm } from '@/templates/street-food/sabah/category-navigation';
import type { ActionState } from './actions';
import {
  discardVisualStudioDraft,
  publishVisualStudioDraft,
  restoreBrandThemeVersion,
  saveVisualStudioDraft,
} from './visual-studio';

export async function applyVisualStudioPresetAction(
  businessId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const presetKey = String(formData.get('presetKey') ?? '').trim();
  try {
    await saveVisualStudioDraft(user, businessId, { presetKey });
    revalidatePath(`/admin/businesses/${businessId}/design`);
    revalidatePath(`/admin/preview/${businessId}`);
    return {
      ok: true,
      message: 'تم حفظ القالب كمسودة للمعاينة (لم يتأثر المنيو المنشور بعد) · Preset saved to draft',
    };
  } catch (err) {
    if (err instanceof TenantAccessError) return { error: 'لا تملك صلاحية تعديل هذا المطعم.' };
    return { error: err instanceof Error ? err.message : 'تعذّر حفظ المسودة.' };
  }
}

export async function saveVisualStudioDraftAction(
  businessId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  try {
    const booleans = Object.fromEntries(
      STOREFRONT_CONTROLS.map(({ key }) => [key, formData.get(key) === 'on']),
    );
    const themePreset = String(formData.get('themePreset') ?? 'classic').trim();
    const categoryStyle = String(formData.get('categoryStyle') ?? 'circles').trim();
    const cardStyle = String(formData.get('cardStyle') ?? 'elevated').trim();
    const buttonStyle = String(formData.get('buttonStyle') ?? 'pill').trim();

    const promotionFields = formData.has('promotionSettings') ? {
      offerPopupEnabled: formData.get('offerPopupEnabled') === 'on',
      promotionBannersEnabled: formData.get('promotionBannersEnabled') === 'on',
      popupOfferKey: String(formData.get('popupOfferKey') ?? '') || null,
      pageSectionOrder: readPageSectionOrder(formData.getAll('pageSectionOrder')),
      promotionBannerSlots: readPromotionBannerSlots(Object.fromEntries(
        formData.getAll('promotionSlotOffer').filter((key): key is string => typeof key === 'string').map(key => [
          key, formData.getAll('promotionSlot:' + key),
        ]),
      )),
      promotionBannerAfter: readPromotionBannerAfter(Object.fromEntries(
        [...formData.entries()]
          .filter(([key, value]) => key.startsWith('promotionAfter:') && typeof value === 'string' && value !== '')
          .map(([key, value]) => [key.slice('promotionAfter:'.length), value]),
      )),
    } : {};
    await saveVisualStudioDraft(user, businessId, {
      colorPrimary: String(formData.get('colorPrimary') ?? '').trim() || undefined,
      colorAccent: String(formData.get('colorAccent') ?? '').trim() || undefined,
      menuPage: String(formData.get('menuPage') ?? '').trim() || undefined,
      menuCard: String(formData.get('menuCard') ?? '').trim() || undefined,
      menuPrice: String(formData.get('menuPrice') ?? '').trim() || undefined,
      variantKey: (String(formData.get('variantKey') ?? 'a').trim() as 'a' | 'b' | 'c'),
      storefrontConfig: {
        ...booleans,
        ...promotionFields,
        ...(formData.has('heroBannerLayoutSettings') ? { heroBannerLayout: heroBannerLayoutFromForm(formData) } : {}),
        ...(formData.has('categoryNavigationSettings') ? { categoryNavigation: categoryNavigationFromForm(formData) } : {}),
        themePreset,
        categoryStyle,
        cardStyle,
        buttonStyle,
      } as never,
    });
    revalidatePath(`/admin/businesses/${businessId}/design`);
    revalidatePath(`/admin/preview/${businessId}`);
    return {
      ok: true,
      message: 'تم حفظ التعديلات كمسودة · Draft saved (live menu untouched)',
    };
  } catch (err) {
    if (err instanceof TenantAccessError) return { error: 'لا تملك صلاحية تعديل هذا المطعم.' };
    return { error: err instanceof Error ? err.message : 'تعذّر حفظ المسودة.' };
  }
}

export async function publishVisualStudioAction(
  businessId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const label = String(formData.get('label') ?? '').trim() || null;
  try {
    const result = await publishVisualStudioDraft(user, businessId, label);
    invalidateProfile(result.publicId);
    revalidatePath('/m/[publicId]', 'layout');
    revalidatePath(`/admin/businesses/${businessId}/design`);
    revalidatePath(`/admin/preview/${businessId}`);
    return {
      ok: true,
      message: `تم نشر التصميم بنجاح (الإصدار v${result.versionNumber}) · Published v${result.versionNumber}`,
    };
  } catch (err) {
    if (err instanceof TenantAccessError) return { error: 'لا تملك صلاحية النشر.' };
    return { error: err instanceof Error ? err.message : 'تعذّر النشر.' };
  }
}

export async function discardVisualStudioDraftAction(
  businessId: string,
  _previous: ActionState,
): Promise<ActionState> {
  void _previous;
  const user = await requireUser();
  try {
    await discardVisualStudioDraft(user, businessId);
    revalidatePath(`/admin/businesses/${businessId}/design`);
    revalidatePath(`/admin/preview/${businessId}`);
    return { ok: true, message: 'تم تجاهل المسودة · Draft discarded' };
  } catch (err) {
    if (err instanceof TenantAccessError) return { error: 'لا تملك صلاحية التعديل.' };
    return { error: err instanceof Error ? err.message : 'تعذّر تجاهل المسودة.' };
  }
}

export async function restoreVisualStudioVersionAction(
  businessId: string,
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const versionId = String(formData.get('versionId') ?? '').trim();
  try {
    const result = await restoreBrandThemeVersion(user, businessId, versionId);
    invalidateProfile(result.publicId);
    revalidatePath('/m/[publicId]', 'layout');
    revalidatePath(`/admin/businesses/${businessId}/design`);
    revalidatePath(`/admin/preview/${businessId}`);
    return {
      ok: true,
      message: `تمت استعادة الإصدار بنجاح (الإصدار الجديد v${result.versionNumber}) · Restored as v${result.versionNumber}`,
    };
  } catch (err) {
    if (err instanceof TenantAccessError) return { error: 'لا تملك صلاحية الاستعادة.' };
    return { error: err instanceof Error ? err.message : 'تعذّر استعادة الإصدار.' };
  }
}
