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
  expect(result.menuItems).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: 'dish', price: 19 }),
      expect.objectContaining({ id: 'new', categoryId: 'grill' }),
    ]),
  );
  expect(base.menuItems).toHaveLength(1);
  expect(base.menuCategories[0]?.nameAr).toBe('مشاوي');
});

it('can restore the original image, price and calories when studio switches are turned back on', () => {
  const saved = { ...base, menuItems: [{ ...base.menuItems[0]!, image: 'photo', calories: 200 }] };
  const view = (show: boolean) =>
    previewProps(saved, {
      visibility: { prices: show, images: show, calories: show },
    }).menuItems?.[0];
  expect(view(false)).toMatchObject({ image: undefined, calories: undefined, noPrice: true });
  expect(view(true)).toMatchObject({ image: 'photo', calories: 200, price: 15 });
  expect(view(true)?.noPrice).toBeFalsy();
});

it('shows a shared option on linked dishes only and removes stale choices without saving', () => {
  const group = {
    key: 'size',
    nameAr: 'الحجم',
    nameEn: 'Size',
    min: 1,
    max: 1,
    options: [{ key: 'lg', nameAr: 'كبير', nameEn: 'Large', price: 3, isDefault: true }],
  };
  const linked = previewProps(base, { choices: { ids: ['dish'], group } });
  const unlinked = previewProps(linked, { choices: { ids: [], group } });
  expect(linked.menuItems?.[0]?.choices).toEqual([group]);
  expect(unlinked.menuItems?.[0]?.choices).toEqual([]);
  expect(base.menuItems[0]).not.toHaveProperty('choices');
});

it('previews campaign order and removes a disabled promotion from both the strip and hero', () => {
  const offer = {
    key: 'new',
    titleAr: 'عرض',
    titleEn: 'Deal',
    image: 'deal.jpg',
    descriptionAr: '',
    descriptionEn: '',
    discountPercent: 20,
  };
  const original = { offers: [{ ...offer, key: 'old' }] };
  const shown = previewProps(original, { offer, offerOrder: ['old', 'new'], featured: ['new'] });
  expect(shown.offers?.map((o) => o.key)).toEqual(['old', 'new']);
  expect(shown.slides?.[0]).toMatchObject({ id: 'offer:new', tagEn: '20% off' });
  const hidden = previewProps(shown, { offer, hidden: true });
  expect(hidden.offers).toEqual(original.offers);
  expect(hidden.slides?.map((s) => s.id)).toEqual(['offer:old']);
  const banners = [{ ...shown.slides![0]!, id: 'banner:1' }];
  expect(previewProps({ slides: banners }, { offer }).slides).toEqual(banners);
});

it('orders a dish within its own section and keeps changes to branch names off the restaurant', () => {
  const source = {
    ...base,
    branches: [{ key: 'main', nameAr: 'رئيسي', nameEn: 'Main', directOrdering: true }],
  };
  const added = previewProps(source, {
    dish: { id: 'new', categoryId: 'grill', nameAr: 'شيش' },
    position: 1,
  });
  expect(added.menuItems?.map((i) => i.id)).toEqual(['dish', 'new']);
  const branch = previewProps(added, { branch: { key: 'main', nameAr: 'الرئيسي', nameEn: 'HQ' } });
  expect(branch.branches?.[0]).toMatchObject({ nameEn: 'HQ', directOrdering: true });
  expect(branch.branchKey).toBe('main');
  expect(source.branches[0]?.nameEn).toBe('Main');
});
