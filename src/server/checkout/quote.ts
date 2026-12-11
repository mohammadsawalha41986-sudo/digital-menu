import { z } from 'zod';
import { distanceKm, quoteDelivery, type DeliveryZoneName } from '@/lib/delivery';
import { ORDER_TYPES } from '@/lib/customers';
import { getPublicProfile } from '@/server/profile/repository';
import type { PublicItem } from '@/server/profile/types';

const key = z.string().trim().min(1).max(80);

export const checkoutQuoteSchema = z.object({
  publicId: z.string().trim().min(1).max(16),
  branchKey: key.optional(),
  menuKey: key.optional(),
  orderType: z.enum(ORDER_TYPES),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  items: z.array(z.object({
    code: key,
    quantity: z.number().int().min(1).max(99),
    selections: z.record(key, z.array(key).max(50)).refine((groups) => Object.keys(groups).length <= 40).optional(),
  })).min(1).max(50),
});

export type CheckoutQuoteRequest = z.infer<typeof checkoutQuoteSchema>;

function selectionDelta(item: PublicItem, selections: Record<string, string[]>): number | null {
  if (Object.keys(selections).some((groupKey) => !item.modifiers.some((group) => group.key === groupKey))) return null;
  let delta = 0;
  for (const group of item.modifiers) {
    const picks = Object.hasOwn(selections, group.key) ? selections[group.key]! : [];
    if (picks.length < group.minSelect || picks.length > group.maxSelect) return null;
    const counts = new Map<string, number>();
    for (const optionKey of picks) {
      const option = group.options.find((candidate) => candidate.key === optionKey);
      if (!option) return null;
      const count = (counts.get(optionKey) ?? 0) + 1;
      if (count > (option.maxQty ?? 1)) return null;
      counts.set(optionKey, count);
      delta += option.priceDeltaMinor;
    }
  }
  return delta;
}

/** Reprice against the same published menu and branch the visitor sees. */
export async function quoteCheckout(input: CheckoutQuoteRequest) {
  const profile = await getPublicProfile(input.publicId, { branchKey: input.branchKey, menuKey: input.menuKey });
  if (!profile ||
      (input.branchKey && profile.activeBranchKey !== input.branchKey) ||
      (input.menuKey && profile.activeMenuKey !== input.menuKey)) {
    return { ok: false, code: 'MENU_UNAVAILABLE' } as const;
  }

  const available = new Map(profile.menus.flatMap(({ categories }) =>
    categories.flatMap(({ items }) => items.map((item) => [item.code, item] as const)),
  ));
  const items = [];
  for (const line of input.items) {
    const item = available.get(line.code);
    if (!item || item.isUnavailable || item.priceMinor === null || item.currency !== profile.currency) {
      return { ok: false, code: 'ITEM_UNAVAILABLE', itemCode: line.code } as const;
    }
    const delta = selectionDelta(item, line.selections ?? {});
    if (delta === null) return { ok: false, code: 'INVALID_CHOICES', itemCode: line.code } as const;
    const unitMinor = item.priceMinor + delta;
    const lineMinor = unitMinor * line.quantity;
    if (!Number.isSafeInteger(lineMinor) || unitMinor < 0) {
      return { ok: false, code: 'ITEM_UNAVAILABLE', itemCode: line.code } as const;
    }
    items.push({ code: item.code, quantity: line.quantity, unitMinor, lineMinor });
  }

  let deliveryMinor = 0;
  let deliveryZone: DeliveryZoneName | undefined;
  if (input.orderType === 'delivery') {
    if (!input.location || !profile.delivery?.origin) {
      return { ok: false, code: 'DELIVERY_LOCATION_REQUIRED' } as const;
    }
    const delivery = quoteDelivery(
      profile.delivery.zones.map(({ feeMinor, ...zone }) => ({ ...zone, fee: feeMinor })),
      distanceKm(profile.delivery.origin, input.location),
    );
    if (delivery.status !== 'in_range') return { ok: false, code: 'DELIVERY_UNAVAILABLE' } as const;
    deliveryMinor = delivery.fee;
    deliveryZone = delivery.zone;
  }

  const subtotalMinor = items.reduce((sum, item) => sum + item.lineMinor, 0);
  const totalMinor = subtotalMinor + deliveryMinor;
  if (!Number.isSafeInteger(totalMinor)) return { ok: false, code: 'TOTAL_OUT_OF_RANGE' } as const;
  return { ok: true, currency: profile.currency, items, subtotalMinor, deliveryMinor, totalMinor, ...(deliveryZone ? { deliveryZone } : {}) } as const;
}
