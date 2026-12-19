import type { MenuOffer } from './context';
import { PROMOTION_PAGE_SLOTS, type StorefrontConfig } from './storefront-config';

export function activePromotionOffers(offers: MenuOffer[], now: number): MenuOffer[] {
  return offers.filter(offer => !offer.endsAt || Date.parse(offer.endsAt) > now);
}

/** Respect explicit placements first; distribute BANNER offers only among visible menu categories. */
export function promotionPlacements(
  offers: MenuOffer[],
  categoryKeys: string[],
  config: Pick<StorefrontConfig, 'promotionBannersEnabled' | 'promotionBannerAfter'> & Partial<Pick<StorefrontConfig, 'promotionBannerSlots'>>,
): Map<string, MenuOffer[]> {
  const result = new Map<string, MenuOffer[]>();
  if (!config.promotionBannersEnabled) return result;
  const anchors = categoryKeys.slice(0, -1);
  let next = 0;
  for (const offer of offers) {
    if (config.promotionBannerSlots && Object.hasOwn(config.promotionBannerSlots, offer.key)) {
      for (const slot of config.promotionBannerSlots[offer.key] ?? []) {
        const target = slot.startsWith('category:') ? slot.slice(9) : null;
        const key = slot === 'auto' && anchors.length ? anchors[next++ % anchors.length] : target && categoryKeys.includes(target) ? target : PROMOTION_PAGE_SLOTS.some(x => x.key === slot) ? 'slot:' + slot : null;
        if (key && !result.get(key)?.some(entry => entry.key === offer.key)) result.set(key, [...(result.get(key) ?? []), offer]);
      }
      continue;
    }
    if (!anchors.length) continue;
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

/** Featured campaigns are daily meal cards; banners have their own placements. */
export function dailyCampaigns(offers: MenuOffer[]): MenuOffer[] {
  return offers.filter(offer => !offer.placement || offer.placement === 'FEATURED');
}
export function sectionCampaigns(offers: MenuOffer[]): MenuOffer[] {
  return offers.filter(offer => offer.placement === 'SECTION' || offer.placement === 'HERO');
}
