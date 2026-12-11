import { openStateOf } from '@/server/business/hours';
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
  direct: z.boolean().optional(),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  items: z.array(z.object({
    code: key,
    quantity: z.number().int().min(1).max(99),
    notes: z.string().trim().max(300).optional(),
    selections: z.record(key, z.array(key).max(50)).refine((groups) => Object.keys(groups).length <= 40).optional(),
  })).min(1).max(50),
});

export type CheckoutQuoteRequest = z.infer<typeof checkoutQuoteSchema>;

function selectionDelta(item: PublicItem, selections: Record<string, string[]>) {
  if (Object.keys(selections).some((groupKey) => !item.modifiers.some((group) => group.key === groupKey))) return null;
  let delta = 0;
  let saving = 0;
  const chosen = [];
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
      saving += (option.originalPriceDeltaMinor ?? option.priceDeltaMinor) - option.priceDeltaMinor;
    }
    if (counts.size) chosen.push({
      nameAr: group.nameAr, nameEn: group.nameEn,
      options: group.options.filter(({ key }) => counts.has(key)).map(({ key, nameAr, nameEn }) => ({
        nameAr, nameEn, quantity: counts.get(key)!,
      })),
    });
  }
  return { delta, saving, chosen };
}

/** Reprice against the same published menu and branch the visitor sees. */
export async function quoteCheckout(input: CheckoutQuoteRequest) {
  const profile = await getPublicProfile(input.publicId, { branchKey: input.branchKey, menuKey: input.menuKey });
  if (!profile ||
      (input.branchKey && profile.activeBranchKey !== input.branchKey) ||
      (input.menuKey && profile.activeMenuKey !== input.menuKey)) {
    return { ok: false, code: 'MENU_UNAVAILABLE' } as const;
  }

  const policy = profile.delivery?.directOrder;
  if (!input.direct && policy?.enabled) return { ok: false, code: 'DIRECT_ORDER_REQUIRED' } as const;
  if (input.direct && !policy?.enabled) return { ok: false, code: 'DIRECT_ORDERS_DISABLED' } as const;

  const available = new Map(profile.menus.flatMap(({ categories }) =>
    categories.flatMap(({ items }) => items.map((item) => [item.code, item] as const)),
  ));
  const items = [];
  let discountMinor = 0;
  for (const line of input.items) {
    const item = available.get(line.code);
    if (!item || item.isUnavailable || item.priceMinor === null || item.currency !== profile.currency) {
      return { ok: false, code: 'ITEM_UNAVAILABLE', itemCode: line.code } as const;
    }
    const choices = selectionDelta(item, line.selections ?? {});
    if (choices === null) return { ok: false, code: 'INVALID_CHOICES', itemCode: line.code } as const;
    const unitMinor = item.priceMinor + choices.delta;
    const lineMinor = unitMinor * line.quantity;
    if (!Number.isSafeInteger(lineMinor) || unitMinor < 0) {
      return { ok: false, code: 'ITEM_UNAVAILABLE', itemCode: line.code } as const;
    }
    discountMinor += ((item.discount?.savingMinor ?? 0) + choices.saving) * line.quantity;
    items.push({ code: item.code, quantity: line.quantity, unitMinor, lineMinor,
      ...(input.direct ? { notes: line.notes ?? null, selections: choices.chosen } : {}),
    });
  }

  const subtotalMinor = items.reduce((sum, item) => sum + item.lineMinor, 0);
  let deliveryMinor = 0;
  let deliveryZone: DeliveryZoneName | undefined;
  if (input.orderType === 'delivery') {
    if (policy?.enabled && !policy.deliveryEnabled) return { ok: false, code: 'DELIVERY_UNAVAILABLE' } as const;
    if (policy?.enabled && profile.delivery?.deliveryHours && openStateOf(profile.delivery.deliveryHours).status !== 'open') {
      return { ok: false, code: 'DELIVERY_CLOSED' } as const;
    }
    if (policy?.enabled && subtotalMinor < policy.minimumMinor) {
      return { ok: false, code: 'DELIVERY_MINIMUM', minimumMinor: policy.minimumMinor, currency: profile.currency } as const;
    }
    if (!input.location || !profile.delivery?.origin) {
      return { ok: false, code: 'DELIVERY_LOCATION_REQUIRED' } as const;
    }
    const delivery = quoteDelivery(
      profile.delivery.zones.map(({ feeMinor, ...zone }) => ({ ...zone, fee: feeMinor })),
      distanceKm(profile.delivery.origin, input.location),
    );
    if (delivery.status !== 'in_range') return { ok: false, code: 'DELIVERY_UNAVAILABLE' } as const;
    deliveryMinor = policy?.enabled && policy.freeFromMinor !== null && subtotalMinor >= policy.freeFromMinor ? 0 : delivery.fee;
    deliveryZone = delivery.zone;
  }

  const totalMinor = subtotalMinor + deliveryMinor;
  if (!Number.isSafeInteger(totalMinor)) return { ok: false, code: 'TOTAL_OUT_OF_RANGE' } as const;
  const taxBps = policy?.enabled ? policy.includedTaxBps : 0;
  const taxMinor = Math.round(totalMinor * taxBps / (10_000 + taxBps));
  return { ok: true, currency: profile.currency, items, subtotalMinor, discountMinor, taxMinor, deliveryMinor, totalMinor,
    ...(deliveryZone ? { deliveryZone } : {}),
    ...(input.direct && policy?.enabled ? { paymentMethods: policy.paymentMethods, etaMinutes: input.orderType === 'delivery' ? policy.etaMinutes : null } : {}),
  } as const;
}
