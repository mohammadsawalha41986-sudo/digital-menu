import { describe, expect, it } from 'vitest';
import { previewProps } from '@/templates/street-food/menu-draft';
import { effectiveSectionStyle } from '@/templates/street-food/sabah/section-layout';

const base = {
  menuCategories: [
    { id: 'grill', nameAr: 'مشاوي', nameEn: 'Grill', icon: '', displayStyle: 'grid' as const },
  ],
  menuItems: [{ id: 'dish', nameAr: 'كباب', nameEn: 'Kebab', price: 15, categoryId: 'grill' }],
};

describe('side preview', () => {
  it('resolves per-device layouts without changing the saved menu', () => {
    const section = previewProps(base, {
      category: { id: 'grill', deviceStyles: { mobile: 'list', tablet: 'inherit', desktop: 'large' } },
    }).menuCategories![0]!;
    expect(effectiveSectionStyle(section.displayStyle!, section.deviceStyles, 'mobile')).toBe('list');
    expect(effectiveSectionStyle(section.displayStyle!, section.deviceStyles, 'tablet')).toBe('grid');
    expect(base.menuCategories[0]).not.toHaveProperty('deviceStyles');
  });
  it('changes only the draft price and preserves dish identity', () => {
    const next = previewProps(base, { dish: { id: 'dish', price: 22 } });
    expect(next.menuItems).toEqual([{ ...base.menuItems[0], price: 22 }]);
    expect(base.menuItems[0]?.price).toBe(15);
  });
  it('can create a dish in a new section and hide an existing section', () => {
    const next = previewProps(base, { dish: { id: 'new', nameAr: 'سلطة', sectionName: 'مقبلات' } });
    expect(next.menuItems?.[0]?.categoryId).toBe(next.menuCategories?.[0]?.id);
    expect(next.menuCategories?.[0]?.nameAr).toBe('مقبلات');
    expect(previewProps(base, { category: { id: 'grill' }, hidden: true })).toMatchObject({
      menuCategories: [],
      menuItems: [],
    });
  });
  it('keeps a usable slide when the only banner is hidden', () => {
    const slide = {
      id: 'banner:1',
      image: 'photo',
      tagAr: '',
      tagEn: '',
      headlineAr: '',
      headlineEn: '',
      subtitleAr: '',
      subtitleEn: '',
      price: 0,
    };
    expect(previewProps({ slides: [slide] }, { slide, hidden: true }).slides?.[0]?.image).toBe('');
  });
});

it('previews Arabic percentage input using the menu discount rules', () => {
  const next = previewProps(base, {
    discount: { mode: 'PERCENT', enabled: true, ids: ['dish'], value: '٢٠٪' },
  });
  expect(next.menuItems?.[0]).toMatchObject({ price: 12, sale: { originalPrice: 15, percent: 20 } });
});

it('keeps section edits while another form changes prices and adds a dish', () => {
  const renamed = previewProps(base, { category: { id: 'grill', nameAr: 'مشاوي اليوم' } });
  const layout = previewProps(renamed, { category: { id: 'grill', displayStyle: 'list' } });
  const priced = previewProps(layout, { dishes: [{ id: 'dish', price: 19 }] });
  const result = previewProps(priced, { dish: { id: 'new', categoryId: 'grill', nameAr: 'شيش' } });
  expect(result.menuCategories?.[0]).toMatchObject({ nameAr: 'مشاوي اليوم', displayStyle: 'list' });
  expect(result.menuItems).toEqual(expect.arrayContaining([
    expect.objectContaining({ id: 'dish', price: 19 }),
    expect.objectContaining({ id: 'new', categoryId: 'grill' }),
  ]));
  expect(base.menuItems).toHaveLength(1);
  expect(base.menuCategories[0]?.nameAr).toBe('مشاوي');
});

it('can restore the original image, price and calories when studio switches are turned back on', () => {
  const saved = { ...base, menuItems: [{ ...base.menuItems[0]!, image: 'photo', calories: 200 }] };
  const view = (show: boolean) => previewProps(saved, {
    visibility: { prices: show, images: show, calories: show },
  }).menuItems?.[0];
  expect(view(false)).toMatchObject({ image: undefined, calories: undefined, noPrice: true });
  expect(view(true)).toMatchObject({ image: 'photo', calories: 200, price: 15 });
  expect(view(true)?.noPrice).toBeFalsy();
});
