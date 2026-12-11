import { describe, expect, it } from 'vitest';
import { asadCategories, belongsToCategory } from '@/templates/street-food/sabah/asad-sections';
import type { MenuCategory, MenuItem } from '@/templates/street-food/sabah/data/menuData';

function category(id: string, nameAr: string): MenuCategory {
  return { id, nameAr, nameEn: nameAr, icon: '' };
}

describe('Asad storefront categories', () => {
  it('preserves the administered category order and shows a tagged item in several sections without copying it', () => {
    const item: MenuItem = {
      id: 'DISH',
      nameAr: 'شواية',
      nameEn: 'Rotisserie',
      categoryId: 'rotisserie',
      price: 31,
      tags: ['individual-meal'],
      isPopular: true,
    };
    const input = [category('rice', 'الأرز'), category('other', 'المعجنات'), category('rotisserie', 'دجاج الشواية')];

    expect(asadCategories(input, [item]).map(({ id }) => id)).toEqual([
      'rice', 'smart-popular', 'other', 'rotisserie', 'smart-individual',
    ]);
    expect(belongsToCategory(item, 'rotisserie')).toBe(true);
    expect(belongsToCategory(item, 'smart-popular')).toBe(true);
    expect(belongsToCategory(item, 'smart-individual')).toBe(true);
    expect(belongsToCategory(item, 'smart-individual', false)).toBe(false);
    expect(belongsToCategory(item, 'smart-family')).toBe(false);
    expect(input.map(({ id }) => id)).toEqual(['rice', 'other', 'rotisserie']);
  });

  it('falls back to an available dish photo in the same category and preserves the custom cover', () => {
    const dish: MenuItem = {
      id: 'DISH', nameAr: 'شواية', nameEn: 'Rotisserie', categoryId: 'chicken', price: 31,
      image: '/dish.webp', imagePosition: '20% 60%', imageSrcSet: '/dish-small.webp 320w',
    };
    const [chicken, dessert] = asadCategories([
      { ...category('chicken', 'شواية'), image: '/cover.webp' }, category('dessert', 'حلو'),
    ], [{ ...dish, image: '/unavailable.webp', isUnavailable: true }, dish]);
    expect(chicken).toMatchObject({ image: '/cover.webp', fallbackImage: '/dish.webp', fallbackImagePosition: '20% 60%' });
    expect(dessert?.fallbackImage).toBeUndefined();
  });

  it('keeps an existing category key and does not show empty smart sections', () => {
    expect(asadCategories([category('offers', 'العروض')], [])).toEqual([category('offers', 'العروض')]);
  });
});
