'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import { TenantAccessError } from '@/server/tenancy/context';
import { ValidationError } from './business-service';
import type { ActionState } from './actions';
import {
  saveBranchChannelConfig,
  saveBranchChannelItemOverride,
  triggerChannelSyncOperation,
} from '@/server/channels/platforms';
import {
  deleteMarketingAdSpend,
  saveMarketingAdSpend,
  saveMarketingIntegration,
  verifyMarketingIntegration,
} from '@/server/marketing/integrations';

function handleErr(error: unknown): ActionState {
  if (error instanceof ValidationError) return { error: error.message };
  if (error instanceof TenantAccessError) return { error: error.message || 'ليست لديك صلاحية لتنفيذ هذا الإجراء.' };
  return { error: error instanceof Error ? error.message : 'حدث خطأ غير متوقع.' };
}

export async function saveBranchChannelConfigAction(
  businessId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await saveBranchChannelConfig(await requireUser(), businessId, data);
    revalidatePath(`/admin/businesses/${businessId}/channels`);
    revalidatePath(`/admin/businesses/${businessId}/channel-pricing`);
    revalidatePath('/admin/delivery-platforms');
    return { message: 'تم حفظ إعدادات القناة والمنصة بنجاح.' };
  } catch (error) {
    return handleErr(error);
  }
}

export async function saveBranchChannelItemOverrideAction(
  businessId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await saveBranchChannelItemOverride(await requireUser(), businessId, {
      branchId: String(data.get('branchId') ?? ''),
      itemId: String(data.get('itemId') ?? ''),
      channel: String(data.get('channel') ?? ''),
      price: String(data.get('price') ?? ''),
      discount: String(data.get('discount') ?? ''),
      available: data.get('available') === 'on' || data.get('available') === 'true',
    });
    revalidatePath(`/admin/businesses/${businessId}/channels`);
    revalidatePath(`/admin/businesses/${businessId}/channel-pricing`);
    return { message: 'تم حفظ تسعير وتوفر الصنف المستقل لهذا الفرع على القناة.' };
  } catch (error) {
    return handleErr(error);
  }
}

export async function triggerChannelSyncAction(
  businessId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    const operation = String(data.get('operation') ?? 'MENU_SYNC') as
      | 'MENU_SYNC'
      | 'ORDER_SYNC'
      | 'SETTLEMENT_RECONCILIATION';
    const run = await triggerChannelSyncOperation(await requireUser(), businessId, {
      branchId: String(data.get('branchId') ?? '').trim() || null,
      channel: String(data.get('channel') ?? ''),
      operation,
    });
    revalidatePath(`/admin/businesses/${businessId}/channels`);
    if (run.status === 'SUCCEEDED') {
      return { message: run.summary };
    }
    return { error: run.summary };
  } catch (error) {
    return handleErr(error);
  }
}

export async function saveMarketingIntegrationAction(
  businessId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await saveMarketingIntegration(await requireUser(), businessId, {
      branchId: String(data.get('branchId') ?? '').trim() || null,
      provider: String(data.get('provider') ?? ''),
      isEnabled: data.get('isEnabled') === 'on' || data.get('isEnabled') === 'true',
      brandId: String(data.get('brandId') ?? '').trim() || null,
      trackingId: String(data.get('trackingId') ?? '').trim() || null,
      secondaryId: String(data.get('secondaryId') ?? '').trim() || null,
      scriptUrl: String(data.get('scriptUrl') ?? '').trim() || null,
      consentRequired: data.get('consentRequired') === 'on' || data.get('consentRequired') === 'true',
      respectDnt: data.get('respectDnt') === 'on' || data.get('respectDnt') === 'true',
      notes: String(data.get('notes') ?? '').trim() || null,
    });
    revalidatePath(`/admin/businesses/${businessId}/marketing`);
    revalidatePath('/admin/marketing');
    return { message: 'تم حفظ إعدادات التكامل التسويقي بنجاح.' };
  } catch (error) {
    return handleErr(error);
  }
}

export async function verifyMarketingIntegrationAction(
  businessId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    const res = await verifyMarketingIntegration(
      await requireUser(),
      businessId,
      String(data.get('provider') ?? ''),
      String(data.get('branchId') ?? '').trim() || null,
    );
    revalidatePath(`/admin/businesses/${businessId}/marketing`);
    revalidatePath('/admin/marketing');
    if (res.status === 'VERIFIED') {
      return { message: res.summary };
    }
    return { error: res.summary };
  } catch (error) {
    return handleErr(error);
  }
}

export async function saveMarketingAdSpendAction(
  businessId: string,
  _prev: ActionState,
  data: FormData,
): Promise<ActionState> {
  try {
    await saveMarketingAdSpend(await requireUser(), businessId, {
      branchId: String(data.get('branchId') ?? '').trim() || null,
      provider: String(data.get('provider') ?? 'other'),
      campaignName: String(data.get('campaignName') ?? ''),
      utmCampaign: String(data.get('utmCampaign') ?? '').trim() || null,
      periodStart: String(data.get('periodStart') ?? ''),
      periodEnd: String(data.get('periodEnd') ?? ''),
      spendMajor: String(data.get('spendMajor') ?? '0'),
      notes: String(data.get('notes') ?? '').trim() || null,
    });
    revalidatePath(`/admin/businesses/${businessId}/marketing`);
    revalidatePath('/admin/marketing');
    return { message: 'تم تسجيل الإنفاق الإعلاني الفعلي بنجاح.' };
  } catch (error) {
    return handleErr(error);
  }
}

export async function deleteMarketingAdSpendAction(
  businessId: string,
  spendId: string,
): Promise<ActionState> {
  try {
    await deleteMarketingAdSpend(await requireUser(), businessId, spendId);
    revalidatePath(`/admin/businesses/${businessId}/marketing`);
    revalidatePath('/admin/marketing');
    return { message: 'تم حذف سجل الإنفاق الإعلاني.' };
  } catch (error) {
    return handleErr(error);
  }
}
