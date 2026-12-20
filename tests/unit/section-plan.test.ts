import { expect, it } from 'vitest';
import {
  arrangeSections,
  categoryKey,
  readSectionPlan,
  planFromForm,
} from '@/templates/street-food/sabah/section-plan';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';
import { previewProps } from '@/templates/street-food/menu-draft';

const categories = ['grill', 'sides'].map((id) => ({
  id,
  nameAr: id,
  nameEn: id,
  icon: '',
  planKey: categoryKey('main', id),
}));
const items = ['a', 'b', 'sold'].map((id) => ({
  id,
  nameAr: id,
  nameEn: id,
  price: 12,
  categoryId: 'grill',
  isUnavailable: id === 'sold',
}));
const rows = [
  { id: 'auto:chef', dishes: ['b', 'a', 'hidden', 'sold'] },
  { id: categoryKey('main', 'sides'), dishes: ['b'] },
  { id: 'auto:deals', dishes: null },
  { id: 'auto:savings', dishes: [] },
  { id: 'auto:recent', dishes: ['a'] },
  { id: categoryKey('main', 'grill'), dishes: ['a'] },
];
it('interleaves real and automatic sections using only dishes in the current menu and retains the originals', () => {
  const data = new FormData();
  data.set('sectionPlan', JSON.stringify(rows));
  const config = readStorefrontConfig({
    sectionPlan: planFromForm(data),
    chefsPickSection: true,
    newItemsSection: true,
  });
  const view = previewProps({}, { config }).storefrontConfig!;
  expect(view).toEqual(config);
  const result = arrangeSections(view, categories, categories, items, [], true)!;
  expect(result.categories.map((c) => c.id)).toEqual(['smart-chefs-pick', 'sides', 'smart-recent', 'grill']);
  expect([...result.ranks.get('smart-chefs-pick')!.keys()]).toEqual(['b', 'a']);
  expect([...result.ranks.get('grill')!.keys()]).toEqual(['a']);
  expect(items[1]!.categoryId).toBe('grill');
});
it('keeps new sections and supports disabling or reverting individual groups', () => {
  const config = readStorefrontConfig({
    sectionPlan: rows.slice(0, -1),
    chefsPickSection: false,
    newItemsSection: false,
  });
  const result = arrangeSections(config, categories, categories, items, [], false)!;
  expect(result.categories.map((c) => c.id)).toEqual(['sides', 'grill']);
  expect(result.ranks.get('grill')?.size).toBe(3);
  expect(
    arrangeSections({ ...config, sectionPlan: null }, categories, categories, items, [], false),
  ).toBeNull();
});
it('rejects duplicate rows, invalid references and malformed dish lists', () => {
  for (const bad of [
    null,
    rows.slice(1),
    [...rows, rows[0]],
    [...rows, { id: 'unknown', dishes: null }],
    [...rows, { id: 'cat:x', dishes: ['a', 'a'] }],
    [...rows, { id: 'cat:x', dishes: [1] }],
  ])
    expect(readSectionPlan(bad)).toBeNull();
});
