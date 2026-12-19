import type { MenuOffer } from './context';
import type { StorefrontConfig } from './storefront-config';

export function activePromotionOffers(offers: MenuOffer[], now: number): MenuOffer[] {
  return offers.filter(offer => !offer.endsAt || Date.parse(offer.endsAt) > now);
}

/** Respect explicit placements first; distribute BANNER offers only among visible menu categories. */
export function promotionPlacements(
  offers: MenuOffer[],
  categoryKeys: string[],
  config: Pick<StorefrontConfig, 'promotionBannersEnabled' | 'promotionBannerAfter'>,
): Map<string, MenuOffer[]> {
  const result = new Map<string, MenuOffer[]>();
  if (!config.promotionBannersEnabled || categoryKeys.length < 2) return result;
  const anchors = categoryKeys.slice(0, -1);
  let next = 0;
  for (const offer of offers) {
    const specified = Object.hasOwn(config.promotionBannerAfter, offer.key)
      ? config.promotionBannerAfter[offer.key] : undefined;
    // A missing/deleted/filtered target must never silently redirect an
    // explicitly configured campaign to another category or branch.
    const target = specified
      ? (anchors.includes(specified) ? specified : undefined)
      : offer.placement === 'BANNER' ? anchors[next++ % anchors.length] : undefined;
    if (!target) continue;
    result.set(target, [...(result.get(target) ?? []), offer]);
  }
  return result;
}

export function choosePopupOffer(offers: MenuOffer[], preferred: string | null): MenuOffer | undefined {
  return offers.find(offer => offer.key === preferred) ?? offers[0];
}
