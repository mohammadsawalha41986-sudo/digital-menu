'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import { requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import { bulkUpdateChannelListings, ChannelListingError, importChannelListings, isSalesChannel, saveChannelListing } from './channel-listings';
import { ParseError } from '@/server/import/parse';
import type { ActionState } from './actions';
import { prisma } from '@/server/db/client';
import { estimateChannelPricing } from '@/lib/channel-pricing';
import { parsePriceToMinor } from '@/lib/money';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';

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

export async function estimateAsadChannelAction(businessId: string, data: FormData) {
  const context = await requireTenantContext(await requireUser(), businessId, 'VIEWER');
  const business = await prisma.business.findFirst({
    where: { id: context.businessId, publicId: ASAD_MENU_ID },
    select: { currency: true },
  });
  if (!business) throw new TenantAccessError();

  const channel = String(data.get('channel') ?? '');
  if (!isSalesChannel(channel)) return null;
  const amount = (key: string) => parsePriceToMinor(String(data.get(key) ?? ''), business.currency) ?? NaN;
  const rate = (key: string) => (parsePriceToMinor(String(data.get(key) ?? ''), 'SAR') ?? NaN) / 100;
  const estimate = estimateChannelPricing({
    priceMinor: amount('priceMinor'),
    discountMinor: amount('discountMinor'),
    costMinor: amount('costMinor'),
    deliveryMinor: amount('deliveryMinor'),
    fixedPaymentMinor: amount('fixedPaymentMinor'),
    commissionRate: rate('commissionRate'),
    paymentRate: rate('paymentRate'),
    taxOnFeesRate: rate('taxOnFeesRate'),
  });
  return estimate ? { channel, estimate } : null;
}

export async function bulkUpdateChannelListingsAction(businessId: string, _state: ActionState, data: FormData): Promise<ActionState> {
  try {
    await bulkUpdateChannelListings(await requireUser(), businessId, data);
    revalidatePath(`/admin/businesses/${businessId}/channel-pricing`);
    return { ok: true, message: 'تم حفظ التعديلات الجماعية للقناة.' };
  } catch (error) {
    if (error instanceof ChannelListingError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'تحتاج هذه العملية إلى صلاحية تعديل كتالوج أسد الحمرا.' };
    throw error;
  }
}

export async function importChannelListingsAction(businessId: string, _state: ActionState, data: FormData): Promise<ActionState> {
  try {
    await importChannelListings(await requireUser(), businessId, data);
    revalidatePath(`/admin/businesses/${businessId}/channel-pricing`);
    return { ok: true, message: 'تم استيراد التعديلات للقناة.' };
  } catch (error) {
    if (error instanceof ChannelListingError || error instanceof ParseError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'تحتاج هذه العملية إلى صلاحية تعديل كتالوج أسد الحمرا.' };
    throw error;
  }
}
