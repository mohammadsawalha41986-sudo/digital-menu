import { describe, expect, it } from 'vitest';
import type { MenuOffer } from '@/templates/street-food/sabah/context';
import { activePromotionOffers, choosePopupOffer, promotionPlacements } from '@/templates/street-food/sabah/promotions';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

const offer = (key: string, placement: MenuOffer['placement'] = 'BANNER'): MenuOffer =>
  ({ key, placement, titleAr: key, titleEn: key, descriptionAr: '', descriptionEn: '' });

describe('V6 campaign layout', () => {
  it('leaves legacy storefronts unchanged', () => {
    const cfg = readStorefrontConfig(null);
    expect(cfg.offerPopupEnabled).toBe(false);
    expect(promotionPlacements([offer('a')], ['cat1','cat2'], cfg).size).toBe(0);
  });
  it('uses a selected active popup and falls back only to an eligible offer', () => {
    const now = Date.parse('2026-12-19T10:00:00Z');
    const active = activePromotionOffers([
      { ...offer('expired'), endsAt: '2026-12-19T10:00:00Z' }, offer('current'), offer('featured'),
    ], now);
    expect(active.map(o => o.key)).toEqual(['current','featured']);
    expect(choosePopupOffer(active,'featured')?.key).toBe('featured');
    expect(choosePopupOffer(active,'expired')?.key).toBe('current');
    expect(choosePopupOffer([],null)).toBeUndefined();
  });
  it('places explicit and automatic offers once, strictly between visible categories', () => {
    const cfg = readStorefrontConfig({ promotionBannersEnabled: true, promotionBannerAfter: { a: 'cat2', missing: 'invisible', last: 'cat3' } });
    const map = promotionPlacements([offer('a','FEATURED'),offer('b'),offer('missing'),offer('last')], ['cat1','cat2','cat3'],cfg);
    expect([...map.entries()].map(([k,offers]) => [k, offers.map(o=>o.key)])).toEqual([['cat2',['a']],['cat1',['b']]]);
    expect(promotionPlacements([offer('a')], ['cat1'],cfg).size).toBe(0);
  });
  it('rejects malformed and prototype keys from saved configuration', () => {
    const cfg = readStorefrontConfig(JSON.parse('{"popupOfferKey":"unexpected <tag>","promotionBannerAfter":{"valid":"cat-1","__proto__":"x","bad":"<script>","constructor":"cat"}}'));
    expect(cfg.popupOfferKey).toBeNull();
    expect(cfg.promotionBannerAfter).toEqual({valid:'cat-1'});
    expect(readStorefrontConfig({pageSectionOrder:['menu','hero','offers','reviews','location']}).pageSectionOrder).toEqual(['menu','hero','offers','reviews','location']);
    expect(readStorefrontConfig({pageSectionOrder:['menu','menu','offers','reviews','location']}).pageSectionOrder).toBeNull();
  });
});
