import { describe, expect, it } from 'vitest';
import { readDailyOfferLayout, orderDailyOffers, dailyOfferLayoutFromForm } from '@/templates/street-food/sabah/daily-offer-layout';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

const list = [{key:'a',price:40,originalPrice:50},{key:'b',price:20,originalPrice:50},{key:'c'}];
describe('Daily offer presentation', () => {
  it('preserves current grid, complete square photos and manual order by default', () => {
    expect(readDailyOfferLayout(null)).toMatchObject({mobile:'grid',tablet:'grid',desktop:'grid',mobileColumns:2,tabletColumns:3,desktopColumns:4,shape:'square',fit:'contain',order:'manual',visible:true});
    expect(orderDailyOffers(list,'manual')).toEqual(list);
  });
  it('validates layouts independently and clamps columns', () => {
    expect(readDailyOfferLayout({mobile:'list',tablet:'carousel',desktop:'invalid',mobileColumns:99,desktopColumns:0,fit:'cover',shape:'landscape',visible:false})).toMatchObject({mobile:'list',tablet:'carousel',desktop:'grid',mobileColumns:2,desktopColumns:4,fit:'cover',shape:'landscape',visible:false});
  });
  it('reads the shared admin checkbox companion and checked value correctly', () => {
    const form = new FormData();
    form.append('visible', '');
    form.append('visible', 'true');
    expect(dailyOfferLayoutFromForm(form).visible).toBe(true);
    form.delete('visible');
    form.append('visible', '');
    expect(dailyOfferLayoutFromForm(form).visible).toBe(false);
    form.set('visible','on');
    expect(dailyOfferLayoutFromForm(form).visible).toBe(true);
  });
  it('orders without mutating source and leaves unpriced cards last', () => {
    expect(orderDailyOffers(list,'price-up').map(x=>x.key)).toEqual(['b','a','c']);
    expect(orderDailyOffers(list,'price-down').map(x=>x.key)).toEqual(['a','b','c']);
    expect(orderDailyOffers(list,'discount').map(x=>x.key)).toEqual(['b','a','c']);
    expect(list.map(x=>x.key)).toEqual(['a','b','c']);
  });
  it('keeps unrelated tenant layout settings', () => {
    const config = readStorefrontConfig({categoryNavigation:{mobile:'circles'},dailyOfferLayout:{mobile:'carousel'}});
    expect(config.categoryNavigation.mobile).toBe('circles');
    expect(config.dailyOfferLayout.mobile).toBe('carousel');
  });
});
