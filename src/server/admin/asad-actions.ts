'use server';

import { revalidatePath } from 'next/cache';
import { createAsadDrafts } from './asad-drafts';
import { requireUser } from '@/server/auth/current-user';
import { TenantAccessError } from '@/server/tenancy/context';
import type { ActionState } from './actions';

export async function createAsadDraftsAction(
  businessId: string,
): Promise<ActionState> {
  const user = await requireUser();
  try {
    const count = await createAsadDrafts(user, businessId);
    revalidatePath(`/admin/businesses/${businessId}`, 'layout');
    revalidatePath(`/admin/build/${businessId}`, 'layout');
    return { ok: true, message: count ? `أُضيفت ${count} مسودات مخفية.` : 'لا توجد مسودات جديدة للإضافة.' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'هذه العملية تتطلب صلاحية تعديل منيو أسد الحمرا.' };
    throw error;
  }
}
