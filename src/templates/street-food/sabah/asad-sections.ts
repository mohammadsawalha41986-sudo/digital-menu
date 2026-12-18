import type { MenuCategory, MenuItem } from './data/menuData';

export const ASAD_MENU_ID = 'DG9PP1';

const smartCategories = {
  'smart-recent': { nameAr: 'جديدنا', nameEn: 'New items', rank: 0.5, matches: (item: MenuItem) => item.isNew },
  'smart-popular': { nameAr: 'مختارات المطعم', nameEn: 'Featured dishes', rank: 1, matches: (item: MenuItem) => item.isPopular },
  'smart-new': { nameAr: 'جديدنا – شعبيات أسد', nameEn: 'New · Asad classics', rank: 2, matches: (item: MenuItem) => item.tags?.includes('asad-classics') },
  'smart-individual': { nameAr: 'الوجبات الفردية', nameEn: 'Individual meals', rank: 7, matches: (item: MenuItem) => item.tags?.includes('individual-meal') },
  'smart-family': { nameAr: 'العروض العائلية والعزائم', nameEn: 'Family meals & gatherings', rank: 8, matches: (item: MenuItem) => item.tags?.includes('family-meal') },
};

export function belongsToCategory(item: MenuItem, categoryId: string, smartEnabled = true) {
  if (smartEnabled && Object.hasOwn(smartCategories, categoryId)) {
    return Boolean(smartCategories[categoryId as keyof typeof smartCategories].matches(item));
  }
  return item.categoryId === categoryId;
}

export function asadCategories(categories: MenuCategory[], items: MenuItem[], includeCollections = true): MenuCategory[] {
  const withCover = (category: MenuCategory, dishes: MenuItem[]): MenuCategory => {
    const item = dishes.find((dish) => !dish.isUnavailable && dish.image);
    return {
      ...category,
      fallbackImage: item?.image,
      fallbackImagePosition: item?.imagePosition,
      fallbackImageSrcSet: item?.imageSrcSet,
    };
  };

  const ordered = categories.map((category) =>
    withCover(category, items.filter((item) => item.categoryId === category.id)),
  );

  if (!includeCollections) return ordered;

  for (const [id, { rank, matches, nameAr, nameEn }] of Object.entries(smartCategories)) {
    const featured = items.filter(matches);
    if (featured.length === 0 || categories.some((category) => category.id === id)) continue;
    ordered.splice(Math.ceil(rank), 0, withCover({ id, nameAr, nameEn, icon: 'Utensils' }, featured));
  }

  return ordered;
}
