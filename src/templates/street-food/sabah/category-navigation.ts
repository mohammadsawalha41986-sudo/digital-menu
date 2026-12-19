// Independent, opt-in category layout. Missing settings preserve all legacy storefronts.
export const CATEGORY_NAV_MODES = ['legacy', 'circles', 'square', 'landscape', 'grid', 'tabs', 'list', 'icons'] as const;
export type CategoryNavMode = typeof CATEGORY_NAV_MODES[number];
export type CategoryNavigation = {
  mobile: CategoryNavMode;
  tablet: CategoryNavMode;
  desktop: CategoryNavMode;
  position: 'menu' | 'after-hero' | 'before-hero';
  sticky: boolean; directory: boolean; title: boolean; images: boolean; names: boolean; counts: boolean; all: boolean; shadow: boolean;
  size: number; gap: number; radius: number; fontSize: number; borderWidth: number;
  columnsMobile: number; columnsTablet: number; columnsDesktop: number;
  background: string | null; text: string | null; border: string | null; active: string | null;
};
const mode = (v: unknown): CategoryNavMode => CATEGORY_NAV_MODES.includes(v as CategoryNavMode) ? v as CategoryNavMode : 'legacy';
const color = (v: unknown): string | null => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null;
const integer = (v: unknown, fallback: number, min: number, max: number) => {
  const n = typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v)) ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
export function readCategoryNavigation(value: unknown): CategoryNavigation {
  const v = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return {
    mobile: mode(v.mobile), tablet: mode(v.tablet), desktop: mode(v.desktop),
    position: v.position === 'after-hero' || v.position === 'before-hero' ? v.position : 'menu',
    sticky: v.sticky !== false, directory: v.directory === true, title: v.title === true,
    images: v.images !== false, names: v.names !== false, counts: v.counts === true, all: v.all !== false, shadow: v.shadow === true,
    size: integer(v.size, 64, 40, 120), gap: integer(v.gap, 12, 4, 32),
    radius: integer(v.radius, 12, 0, 32), fontSize: integer(v.fontSize, 13, 11, 18), borderWidth: integer(v.borderWidth, 1, 0, 4),
    columnsMobile: integer(v.columnsMobile, 2, 1, 4), columnsTablet: integer(v.columnsTablet, 4, 2, 6), columnsDesktop: integer(v.columnsDesktop, 6, 2, 8),
    background: color(v.background), text: color(v.text), border: color(v.border), active: color(v.active),
  };
}
export function hasCustomCategoryNavigation(config: CategoryNavigation): boolean {
  return [config.mobile, config.tablet, config.desktop].some(m => m !== 'legacy');
}
export function categoryNavigationFromForm(form: FormData): CategoryNavigation {
  const v: Record<string, unknown> = {};
  for (const key of ['mobile','tablet','desktop','position','size','gap','radius','fontSize','borderWidth','columnsMobile','columnsTablet','columnsDesktop','background','text','border','active']) v[key] = form.get('categoryNav:'+key);
  for (const key of ['sticky','directory','title','images','names','counts','all','shadow']) v[key] = form.has('categoryNav:'+key);
  return readCategoryNavigation(v);
}
