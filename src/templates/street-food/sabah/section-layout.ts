/**
 * How one section of the menu lays out its dishes. The restaurant picks a
 * style per section; `auto` (the default) follows the restaurant-wide layout,
 * in the same adaptive grid as every other section.
 */
export const SECTION_STYLES = ['auto', 'grid', 'large', 'list', 'carousel', 'featured'] as const;
export type SectionStyle = (typeof SECTION_STYLES)[number];

export function isSectionStyle(value: unknown): value is SectionStyle {
  return typeof value === 'string' && (SECTION_STYLES as readonly string[]).includes(value);
}

/**
 * A run of cards: the adaptive grid, or the two-up large photos.
 *
 * The grid's columns follow the width of the menu's content, not the screen
 * (sabah.css, `.sf-grid`): one below 300px, two to 900px (phones and portrait
 * tablets), three to 1150px, then four. Incomplete rows retain the same card size and order.
 */
export type CardRun = { kind: 'grid' } | { kind: 'large' };

/** What the section is drawn as, once the style meets the dish count. */
export type SectionLayout =
  | CardRun
  | { kind: 'list' }
  | { kind: 'carousel' }
  /** The first dish drawn wide (photo beside the text), the rest below it. */
  | { kind: 'featured'; rest: CardRun | null };

const grid: CardRun = { kind: 'grid' };

/** One wide dish, then the grid for the others (nothing when it was the only one). */
const featured = (count: number): SectionLayout => ({
  kind: 'featured',
  rest: count > 1 ? grid : null,
});

/**
 * @param style the restaurant's choice for this section
 * @param fallback the restaurant-wide photo layout, which `auto` follows
 * @param count the dishes the visitor sees in the section right now
 */
export function resolveSectionLayout(
  style: SectionStyle,
  fallback: 'grid' | 'large' | 'list',
  count: number,
): SectionLayout {
  switch (style) {
    case 'grid':
      return grid;
    case 'large':
      return count <= 1 ? grid : { kind: 'large' };
    case 'list':
      return { kind: 'list' };
    case 'carousel':
      // Too few dishes to scroll: show them whole instead.
      return count < 3 ? grid : { kind: 'carousel' };
    case 'featured':
      return featured(count);
    case 'auto':
      // Keep a lone dish as a regular grid card, rather than promoting it.
      if (count === 1) return grid;
      if (fallback === 'list') return { kind: 'list' };
      if (fallback === 'large') return { kind: 'large' };
      return grid;
  }
}

export const SECTION_DEVICES = ['mobile', 'tablet', 'desktop'] as const;
export type SectionDevice = (typeof SECTION_DEVICES)[number];
export const PHOTO_SHAPES = ['auto', 'circle', 'square', 'rectangle', 'portrait'] as const;
export type PhotoShape = (typeof PHOTO_SHAPES)[number];
export function readPhotoShape(value: unknown): PhotoShape {
  return PHOTO_SHAPES.find(shape => shape === value) ?? 'auto';
}
export type DeviceSectionStyles = Record<SectionDevice, SectionStyle | 'inherit'> & { photoShape?: PhotoShape };

export function readDeviceSectionStyles(value: unknown): DeviceSectionStyles {
  const fields = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const read = (device: SectionDevice): SectionStyle | 'inherit' => {
    const style = fields[device];
    return isSectionStyle(style) ? style : 'inherit';
  };
  const photoShape = readPhotoShape(fields.photoShape);
  return { mobile: read('mobile'), tablet: read('tablet'), desktop: read('desktop'), ...(photoShape === 'auto' ? {} : {photoShape}) };
}

export function effectiveSectionStyle(fallback: SectionStyle, devices: DeviceSectionStyles | undefined, device: SectionDevice): SectionStyle {
  const chosen = devices?.[device];
  return chosen && chosen !== 'inherit' ? chosen : fallback;
}

export function sectionDevice(width: number): SectionDevice {
  return width >= 1024 ? 'desktop' : width >= 640 ? 'tablet' : 'mobile';
}

export type SectionBannerPosition = 'before' | 'after' | 'hidden';
export function readSectionBannerPosition(value: unknown): SectionBannerPosition {
  return value === 'before' || value === 'hidden' ? value : 'after';
}
