import { normalizeSearchText } from '@/lib/search-text';
import type { MenuCategory, MenuItem } from './data/menuData';

export const ASAD_MENU_ID = 'DG9PP1';

const smartCategories = {
  'smart-recent': { nameAr: 'جديدنا', nameEn: 'New items', rank: 0.5, matches: (item: MenuItem) => item.isNew },
  'smart-popular': { nameAr: 'الأكثر طلبًا', nameEn: 'Most popular', rank: 1, matches: (item: MenuItem) => item.isPopular },
  'smart-new': { nameAr: 'جديدنا – شعبيات أسد', nameEn: 'New · Asad classics', rank: 2, matches: (item: MenuItem) => item.tags?.includes('asad-classics') },
  'smart-individual': { nameAr: 'الوجبات الفردية', nameEn: 'Individual meals', rank: 7, matches: (item: MenuItem) => item.tags?.includes('individual-meal') },
  'smart-family': { nameAr: 'العروض العائلية والعزائم', nameEn: 'Family meals & gatherings', rank: 8, matches: (item: MenuItem) => item.tags?.includes('family-meal') },
};

const categoryPatterns = [
  /عروض|deals|offers/u,
  /اكثر طلب|most popular/u,
  /جديد|شعبيات|new items/u,
  /شواي|rotisserie/u,
  /فحم|charcoal/u,
  /مقلي|بروست|fried|broast/u,
  /مضغوط|كبس|madghout|kabsa/u,
  /فردي|individual/u,
  /عائل|عزائم|family/u,
  /مشويات|grills/u,
  /منتو|فرموز|mantou|farmouz/u,
  /جريش|ايدام|jareesh|stew/u,
  /مقبل|سلط|appetizer|salad/u,
  /ارز|اضاف|rice|extras/u,
  /حلو|dessert/u,
  /مشروب|البان|beverage|drinks/u,
];

export function belongsToCategory(item: MenuItem, categoryId: string, smartEnabled = true) {
  if (smartEnabled && Object.hasOwn(smartCategories, categoryId)) {
    return Boolean(smartCategories[categoryId as keyof typeof smartCategories].matches(item));
  }
  return item.categoryId === categoryId;
}

export function asadCategories(categories: MenuCategory[], items: MenuItem[]): MenuCategory[] {
  const ranked = categories.map((category) => {
    const name = normalizeSearchText(`${category.nameAr} ${category.nameEn}`);
    const position = categoryPatterns.findIndex((pattern) => pattern.test(name));
    return { category, rank: position === -1 ? categoryPatterns.length : position };
  });

  for (const [id, { rank, matches, nameAr, nameEn }] of Object.entries(smartCategories)) {
    const featured = items.filter(matches);
    if (featured.length === 0 || categories.some((category) => category.id === id)) continue;
    ranked.push({
      rank,
      category: { id, nameAr, nameEn, icon: 'Utensils', image: featured.find((item) => item.image)?.image },
    });
  }

  return ranked.sort((a, b) => a.rank - b.rank).map(({ category }) => category);
}
