'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { parsePriceToMinor } from '@/lib/money';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { invalidateProfile } from '@/server/profile/cache';
import { requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import { ValidationError } from './business-service';

const operation = z.object({ kind: z.enum(['percent', 'fixed']), amount: z.string().trim().min(1).max(18) });
const selection = z.array(z.object({ id: z.string().min(1).max(64), version: z.string().datetime() })).min(1).max(100);

type Operation = z.infer<typeof operation>;
type Selection = z.infer<typeof selection>;

function priceAfter(old: number | null, currency: string, { kind, amount }: Operation) {
  if (old === null) throw new ValidationError('Set a base price for every selected dish before using a relative price change.');
  const negative = amount.startsWith('-');
  const absolute = amount.replace(/^[+-]/, '');
  const change = parsePriceToMinor(absolute, kind === 'percent' ? 'SAR' : currency);
  if (change === null || change > (kind === 'percent' ? 10000 : 100_000_000)) {
    throw new ValidationError('Enter a valid change between −100% and +100%, or a valid fixed amount.');
  }
  const signed = negative ? -change : change;
  const result = kind === 'percent' ? Math.round(old * (10000 + signed) / 10000) : old + signed;
  if (result < 0 || result > 100_000_000) throw new ValidationError('A resulting price is outside the supported range.');
  return result;
}

export async function bulkDishPricingAction(businessId: string, requested: Selection, adjustment: Operation, confirmed = false) {
  const user = await requireUser();
  const entries = selection.safeParse(requested);
  const change = operation.safeParse(adjustment);
  if (!entries.success || !change.success || new Set(entries.data.map(({ id }) => id)).size !== entries.data.length) {
    return { error: 'Choose up to 100 distinct dishes and enter a price change.' };
  }
  try {
    const context = await requireTenantContext(user, businessId, 'EDITOR');
    const ids = entries.data.map(({ id }) => id);
    const versions = new Map(entries.data.map(({ id, version }) => [id, version]));
    const rows = await prisma.$transaction(async (tx) => {
      const current = await tx.menuItem.findMany({
        where: { businessId: context.businessId, id: { in: ids } },
        orderBy: { id: 'asc' },
        select: { id: true, itemCode: true, nameAr: true, priceMinor: true, currency: true, updatedAt: true },
      });
      if (current.length !== ids.length) throw new ValidationError('A selected dish was removed or is outside this restaurant.');
      const preview = current.map((item) => {
        if (versions.get(item.id) !== item.updatedAt.toISOString()) throw new ValidationError('A dish changed. Refresh the list and preview the changes again.');
        return { ...item, next: priceAfter(item.priceMinor, item.currency, change.data) };
      });

      if (confirmed) {
        const changed = preview.filter((item) => item.next !== item.priceMinor);
        for (const item of changed) {
          const saved = await tx.menuItem.updateMany({
            where: { businessId: context.businessId, id: item.id, updatedAt: item.updatedAt },
            data: { priceMinor: item.next, updatedAt: new Date(Math.max(Date.now(), item.updatedAt.getTime() + 1)) },
          });
          if (!saved.count) throw new ValidationError('A dish changed. Refresh the list and preview the changes again.');
        }
        await tx.priceHistory.createMany({ data: changed.map((item) => ({
          businessId: context.businessId, itemId: item.id, itemCode: item.itemCode, currency: item.currency,
          oldPriceMinor: item.priceMinor, newPriceMinor: item.next, changedById: user.id,
        })) });
        await tx.auditLog.create({ data: {
          action: 'item.bulk_price_updated', entity: 'menu_item', businessId: context.businessId, userId: user.id,
          metadata: { scope: 'base_menu', changes: changed.map(({ id, priceMinor, next, currency }) => ({ id, currency, old: priceMinor, next })) },
        } });
      }
      return preview.map(({ id, nameAr, currency, priceMinor, next }) => ({ id, nameAr, currency, priceMinor, next }));
    }, { isolationLevel: 'Serializable' });

    if (confirmed) {
      const business = await prisma.business.findUniqueOrThrow({ where: { id: context.businessId }, select: { publicId: true } });
      invalidateProfile(business.publicId);
      revalidatePath(`/m/${business.publicId}`, 'layout');
      revalidatePath(`/admin/businesses/${context.businessId}`, 'layout');
    }
    return { rows };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied.' };
    if (error instanceof ValidationError) return { error: error.message };
    if ((error as { code?: string })?.code === 'P2034') return { error: 'A dish changed. Refresh and preview the changes again.' };
    throw error;
  }
}
