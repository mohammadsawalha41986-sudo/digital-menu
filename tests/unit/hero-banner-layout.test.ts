import { describe, expect, it } from 'vitest';
import { bannerAspect, DEFAULT_HERO_BANNER_LAYOUT, heroBannerLayoutFromForm, isAdaptiveBanner, readHeroBannerLayout } from '@/templates/street-food/sabah/hero-banner-layout';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

describe('responsive campaign banners', () => {
  it('defaults to a complete image for existing and new uploads, but not dish slides', () => {
    const config = readStorefrontConfig(undefined).heroBannerLayout;
    expect(config).toEqual(DEFAULT_HERO_BANNER_LAYOUT);
    expect(isAdaptiveBanner(config, { id: 'banner:1', image: '/photo.webp' })).toBe(true);
    expect(isAdaptiveBanner(config, { id: 'banner:1', image: '' })).toBe(false);
    expect(isAdaptiveBanner(config, { id: 'dish-1', image: '/dish.webp' })).toBe(false);
    expect(isAdaptiveBanner({ ...config, mode: 'legacy' }, { id: 'banner:1', image: '/photo.webp' })).toBe(false);
  });
  it('validates device caps, and keeps every original aspect ratio', () => {
    expect(readHeroBannerLayout({ mode: 'bad', mobileMaxHeight: -1, tabletMaxHeight: 1000, desktopMaxHeight: NaN }))
      .toEqual({ mode: 'auto', mobileMaxHeight: 160, tabletMaxHeight: 800, desktopMaxHeight: 440 });
    for (const ratio of [9 / 16, 1, 16 / 9, 4]) expect(bannerAspect(ratio)).toBe(ratio);
    expect(bannerAspect(0)).toBe(16 / 9);
  });
  it('stores the explicit form settings without affecting category navigation', () => {
    const form = new FormData();
    form.set('heroBannerMode', 'legacy');
    form.set('heroBannerMobileHeight', '280');
    form.set('heroBannerDesktopHeight', '500');
    const config = readStorefrontConfig({ categoryNavigation: { mobile: 'circles' }, heroBannerLayout: heroBannerLayoutFromForm(form) });
    expect(config.heroBannerLayout).toEqual({ mode: 'legacy', mobileMaxHeight: 280, tabletMaxHeight: 400, desktopMaxHeight: 500 });
    expect(config.categoryNavigation.mobile).toBe('circles');
    expect(readStorefrontConfig(config)).toEqual(config);
  });
});
