/** Only uploaded campaign banners use this setting; dish/offer fallbacks are unchanged. */
export interface HeroBannerLayout {
  mode: 'auto' | 'legacy';
  mobileMaxHeight: number;
  tabletMaxHeight: number;
  desktopMaxHeight: number;
}

export const DEFAULT_HERO_BANNER_LAYOUT: HeroBannerLayout = {
  mode: 'auto',
  mobileMaxHeight: 360,
  tabletMaxHeight: 400,
  desktopMaxHeight: 440,
};

function height(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(160, Math.min(800, Math.round(value))) : fallback;
}

export function readHeroBannerLayout(value: unknown): HeroBannerLayout {
  const fields = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  return {
    mode: fields.mode === 'legacy' ? 'legacy' : 'auto',
    mobileMaxHeight: height(fields.mobileMaxHeight, DEFAULT_HERO_BANNER_LAYOUT.mobileMaxHeight),
    tabletMaxHeight: height(fields.tabletMaxHeight, DEFAULT_HERO_BANNER_LAYOUT.tabletMaxHeight),
    desktopMaxHeight: height(fields.desktopMaxHeight, DEFAULT_HERO_BANNER_LAYOUT.desktopMaxHeight),
  };
}

export function isAdaptiveBanner(layout: HeroBannerLayout, slide: { id: string; image?: string }) {
  return layout.mode === 'auto' && slide.id.startsWith('banner:') && Boolean(slide.image);
}

export function bannerAspect(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 16 / 9;
}

export function heroBannerLayoutFromForm(form: FormData): HeroBannerLayout {
  const number = (key: string) => {
    const entry = form.get(key);
    return typeof entry === 'string' && entry.trim() !== '' ? Number(entry) : undefined;
  };
  return readHeroBannerLayout({
    mode: form.get('heroBannerMode'),
    mobileMaxHeight: number('heroBannerMobileHeight'),
    tabletMaxHeight: number('heroBannerTabletHeight'),
    desktopMaxHeight: number('heroBannerDesktopHeight'),
  });
}
