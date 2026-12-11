'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { requireBranchContext, TenantAccessError } from '@/server/tenancy/context';
import { ChannelListingError, isSalesChannel, parseChannelListing } from './channel-listings';
import type { ActionState } from './actions';

export async function saveBranchChannelAction(
  businessId: string, branchId: string, _state: ActionState, data: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const channel = String(data.get('channel') ?? '');
  if (!isSalesChannel(channel)) return { error: 'اختر قناة صالحة · Select a valid channel' };
  try {
    const context = await requireBranchContext(user, businessId, branchId, 'MANAGER');
    await prisma.$transaction(async (tx) => {
      const branch = await tx.branch.findFirstOrThrow({
        where: { id: context.branchId, businessId: context.businessId }, select: { independentMenuId: true },
      });
      const item = await tx.menuItem.findFirst({
        where: {
          id: String(data.get('itemId') ?? ''), businessId: context.businessId,
          category: { menu: branch.independentMenuId ? { id: branch.independentMenuId } : { independentBranch: null } },
        },
        select: { id: true, currency: true },
      });
      if (!item) throw new TenantAccessError();
      const key = { branchId: context.branchId, itemId: item.id, channel };
      const where = { branchId_itemId_channel: key };
      const previous = await tx.branchChannelListing.findUnique({ where });
      if ((previous?.updatedAt.toISOString() ?? '') !== data.get('version')) {
        throw new ChannelListingError('تم تعديل السعر في شاشة أخرى · Refresh to load the latest price');
      }
      const next = data.get('mode') === 'inherit' ? null : parseChannelListing(data, item.currency);
      if (next) await tx.branchChannelListing.upsert({
        where, create: { ...key, ...next },
        update: { ...next, updatedAt: new Date(Math.max(Date.now(), (previous?.updatedAt.getTime() ?? 0) + 1)) },
      });
      else await tx.branchChannelListing.deleteMany({ where: key });
      const before = previous ? { ...previous, updatedAt: previous.updatedAt.toISOString() } : null;
      await tx.auditLog.create({ data: {
        action: 'branch.channel_price_updated', entity: 'menu_item', entityId: item.id, businessId: context.businessId,
        userId: user.id, metadata: { branchId, channel, before, after: next },
      } });
    }, { isolationLevel: 'Serializable' });
    revalidatePath(`/admin/locations/${businessId}/${branchId}`);
    return { ok: true, message: 'تم حفظ تسعير الفرع · Branch channel settings saved' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied.' };
    if (error instanceof ChannelListingError) return { error: error.message };
    if ((error as { code?: string })?.code === 'P2034' || (error as { code?: string })?.code === 'P2002') {
      return { error: 'Concurrent update. Refresh and try again.' };
    }
    throw error;
  }
}
