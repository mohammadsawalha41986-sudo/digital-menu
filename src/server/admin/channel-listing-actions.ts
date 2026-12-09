'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import { TenantAccessError } from '@/server/tenancy/context';
import { ChannelListingError, saveChannelListing } from './channel-listings';
import type { ActionState } from './actions';

export async function saveChannelListingAction(businessId: string, data: FormData): Promise<ActionState> {
  try {
    await saveChannelListing(await requireUser(), businessId, data);
    revalidatePath(`/admin/businesses/${businessId}/channel-pricing`);
    return { ok: true, message: 'تم حفظ تسعير الصنف للقناة.' };
  } catch (error) {
    if (error instanceof ChannelListingError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'تحتاج هذه العملية إلى صلاحية تعديل كتالوج أسد الحمرا.' };
    throw error;
  }
}
