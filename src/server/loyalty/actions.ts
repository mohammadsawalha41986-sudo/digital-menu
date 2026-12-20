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

export async function walletAdminAction(businessId: string, _previous: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const { saveCatalogItem, removeTier, issueWalletCode, adjustPoints, confirmClaim } = await import('./wallet');
  const field = (name: string) => String(form.get(name) ?? '');
  try {
    let message = 'تم الحفظ / Saved.';
    switch (field('operation')) {
      case 'reward':
      case 'tier':
        await saveCatalogItem(user, businessId, { kind: field('operation') === 'reward' ? 'reward' : 'tier', id: field('catalogId') || undefined, nameAr: field('nameAr'), nameEn: field('nameEn'), points: Number(field('points')), minimum: Number(field('minimum')), enabled: form.get('active') === 'on' });
        break;
      case 'removeTier': await removeTier(user, businessId, field('catalogId')); break;
      case 'issue':
      case 'revoke': {
        const code = await issueWalletCode(user, businessId, field('customerId'), field('operation') === 'revoke');
        message = code ? 'رمز العميل الخاص (يُعرض مرة واحدة، أرسله بعد التحقق من الهوية): ' + code : 'تم إلغاء الرمز / Access revoked.';
        break;
      }
      case 'adjust': await adjustPoints(user, businessId, field('customerId'), Number(field('delta')), field('reason'), field('requestId')); break;
      case 'claim': message = 'تم تأكيد تسليم المكافأة / Confirmed: ' + await confirmClaim(user, businessId, field('claimCode').trim()); break;
      default: return { error: 'Invalid operation.' };
    }
    revalidatePath(`/admin/businesses/${businessId}/loyalty`);
    return { ok: true, message };
  } catch (error) { return errorState(error); }
}
