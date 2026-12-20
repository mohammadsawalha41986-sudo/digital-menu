import { COLLECTIONS } from './collections';
import type { MenuCategory, MenuItem } from './data/menuData';
import type { StorefrontConfig } from './storefront-config';
import { DEALS_ID } from './deals';

export type SectionPlan = { id: string; dishes: string[] | null }[];
export const categoryKey = (menu: string, key: string) => 'cat:' + encodeURIComponent(menu) + ':' + key;
export const collectionIds = {
  savings: 'smart-offers',
  chef: 'smart-chefs-pick',
  deals: DEALS_ID,
  recent: 'smart-recent',
};

export function readSectionPlan(raw: unknown): SectionPlan | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > 2000) return null;
  const ids = new Set<string>();
  const result: SectionPlan = [];
  for (const entry of raw) {
    if (
      !entry ||
      typeof entry.id !== 'string' ||
      entry.id.length > 512 ||
      ids.has(entry.id) ||
      (!entry.id.startsWith('cat:') && !COLLECTIONS.some((c) => 'auto:' + c.id === entry.id))
    )
      return null;
    ids.add(entry.id);
    const picks = entry.dishes;
    if (
      picks !== null &&
      (!Array.isArray(picks) ||
        picks.length > 5000 ||
        picks.some((code) => typeof code !== 'string' || !code || code.length > 256) ||
        new Set(picks).size !== picks.length)
    )
      return null;
    result.push({ id: entry.id, dishes: picks });
  }
  return COLLECTIONS.every((c) => ids.has('auto:' + c.id)) ? result : null;
}

export function planFromForm(data: FormData) {
  try {
    return readSectionPlan(JSON.parse(String(data.get('sectionPlan'))));
  } catch {
    return null;
  }
}

export function arrangeSections(
  config: StorefrontConfig,
  base: MenuCategory[],
  originals: MenuCategory[],
  items: MenuItem[],
  deals: MenuItem[],
  asad: boolean,
) {
  if (!config.sectionPlan) return null;
  const available = items.filter((i) => !i.isUnavailable);
  const defaults = {
    savings: available.filter((i) => i.sale || i.isOffer).slice(0, 8),
    chef: available.filter((i) => i.image && (i.descriptionAr || i.descriptionEn || i.isPopular)).slice(0, 6),
    deals,
    recent: available.filter((i) => i.isNew),
  };
  const categories: MenuCategory[] = [];
  const ranks = new Map<string, Map<string, number>>();
  const byCode = new Map(items.map((item) => [item.id, item]));
  const regular = new Map(base.map((cat) => [cat.planKey ?? 'cat:' + cat.id, cat]));
  const entries = new Map(config.sectionPlan.map((row) => [row.id, row.dishes]));
  for (const key of regular.keys()) if (!entries.has(key)) entries.set(key, null);
  for (const [key, picks] of entries) {
    const collection = COLLECTIONS.find((c) => 'auto:' + c.id === key);
    const view = collection && config.collectionLayouts?.[collection.id];
    if (collection && !config[collection.flag]) continue;
    const cat: MenuCategory | undefined = collection
      ? {
          id: collectionIds[collection.id],
          nameAr: collection.ar,
          nameEn: collection.en,
          icon: 'Utensils',
          displayStyle: view?.layout,
          planKey: key,
        }
      : regular.get(key);
    if (!cat) continue;
    const dishes =
      picks === null
        ? collection
          ? defaults[collection.id]
          : items.filter((i) => i.categoryId === cat.id && (!i.planKey || i.planKey === key))
        : picks
            .map((code) => byCode.get(code))
            .filter((i): i is MenuItem => !!i && (!collection || !i.isUnavailable));
    if (!dishes.length || (asad && config.onlyAvailableCategories && dishes.every((i) => i.isUnavailable)))
      continue;
    const cover = dishes.find((i) => i.image && !i.isUnavailable);
    categories.push({
      ...cat,
      planKey: key,
      fallbackImage: cover?.image,
      fallbackImageSrcSet: cover?.imageSrcSet,
      fallbackImagePosition: cover?.imagePosition,
    });
    ranks.set(cat.id, new Map(dishes.map((dish, index) => [dish.id, index])));
  }
  for (const cat of originals)
    if (cat.id !== 'smart-recent' && !base.some((b) => b.id === cat.id)) categories.push(cat);
  return { categories, ranks };
}
