'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import type { ActionState } from '@/server/admin/actions';
import { TenantAccessError } from '@/server/tenancy/context';
import { LoyaltyError, redeemLoyaltyReward, saveLoyaltyProgram } from './service';

function errorState(error: unknown): ActionState {
  if (error instanceof LoyaltyError) return { error: error.message };
  if (error instanceof TenantAccessError) return { error: 'Loyalty workspace unavailable.' };
  throw error;
}

export async function saveLoyaltyAction(businessId: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await saveLoyaltyProgram(user, businessId, {
      enabled: form.get('enabled') === 'on',
      spendStep: String(form.get('spendStep') ?? ''),
      pointsPerStep: Number(form.get('pointsPerStep')),
      rewardCost: Number(form.get('rewardCost')),
      rewardName: String(form.get('rewardName') ?? ''),
    });
    revalidatePath(`/admin/businesses/${businessId}/loyalty`);
    return { ok: true, message: 'Loyalty settings saved.' };
  } catch (error) {
    return errorState(error);
  }
}

export async function redeemLoyaltyAction(businessId: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    const reward = await redeemLoyaltyReward(user, businessId, String(form.get('customerId') ?? ''), String(form.get('redemptionId') ?? ''));
    revalidatePath(`/admin/businesses/${businessId}/loyalty`);
    return { ok: true, message: `Reward redeemed: ${reward}` };
  } catch (error) {
    return errorState(error);
  }
}
