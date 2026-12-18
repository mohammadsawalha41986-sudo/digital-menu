'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import { invalidateProfile } from '@/server/profile/cache';
import { TenantAccessError } from '@/server/tenancy/context';
import { STOREFRONT_CONTROLS } from '@/templates/street-food/sabah/storefront-config';
import { resolveStorefrontPreset } from '@/templates/street-food/sabah/storefront-presets';
import type { ActionState } from './actions';
import { saveStorefrontConfig } from './storefront';

export async function saveStorefrontAction(businessId: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const toggles = {
    ...Object.fromEntries(STOREFRONT_CONTROLS.map(({ key }) => [key, form.get(key) === 'on'])),
    ...(form.has('preset') ? { preset: resolveStorefrontPreset(form.get('preset')).key } : {}),
    ...(form.has('usePresetLayout') ? { usePresetLayout: form.get('usePresetLayout') === 'on' } : {}),
  };
  try {
    const business = await saveStorefrontConfig(user, businessId, toggles);
    invalidateProfile(business.publicId);
    revalidatePath('/m/[publicId]', 'layout');
    revalidatePath(`/admin/businesses/${business.id}/design`);
    revalidatePath(`/admin/preview/${business.id}`);
    return { ok: true, message: 'تم حفظ واجهة المنيو · Homepage settings saved' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'You do not have access to edit this homepage.' };
    throw error;
  }
}
