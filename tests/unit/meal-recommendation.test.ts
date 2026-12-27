import { describe, expect, it } from 'vitest';
import { isSimpleComboItem, recommendMealSet } from '@/templates/street-food/sabah/meal-recommendation';
import type { MenuItem } from '@/templates/street-food/sabah/data/menuData';

const item = (id: string, price: number, extra: Partial<MenuItem> = {}): MenuItem =>
  ({ id, price, nameAr: id, nameEn: id, categoryId: 'test', ...extra });

describe('V7 fixed-price meal planner', () => {
  it('fits the total budget across duplicate meal sets using actual item prices', () => {
    const buckets = { mains: [item('main', 22), item('expensive', 50)], sides: [item('side', 5)], drinks: [item('drink', 3)] };
    expect(recommendMealSet(buckets, 60, 2, 2).map(i => i.id)).toEqual(['main', 'side', 'drink']);
    expect(recommendMealSet(buckets, 59.99, 2, 2).reduce((s, i) => s + i.price, 0) * 2).toBeLessThanOrEqual(59.99);
    expect(recommendMealSet(buckets, 10, 2, 2)).toEqual([]);
  });
  it('excludes unavailable, unpriced and customizable dishes', () => {
    expect(isSimpleComboItem(item('none', 10, { noPrice: true }))).toBe(false);
    expect(isSimpleComboItem(item('sold', 10, { isUnavailable: true }))).toBe(false);
    expect(isSimpleComboItem(item('size', 10, { options: [{ nameAr: 'x', nameEn: 'x', price: 5 }] }))).toBe(false);
    expect(isSimpleComboItem(item('rice', 10, { choices: [{ key: 'r', nameAr: 'r', nameEn: 'r', min: 1, max: 1, options: [] }] }))).toBe(false);
    expect(recommendMealSet({ mains: [item('sold', 1, { isUnavailable: true })], sides: [], drinks: [] }, 100, 1, 2)).toEqual([]);
  });
  it('rejects invalid set counts and does not duplicate the same item within a set', () => {
    const same = item('one', 10);
    const buckets = { mains: [same], sides: [same], drinks: [] };
    expect(recommendMealSet(buckets, 100, 9, 2)).toEqual([]);
    expect(recommendMealSet(buckets, NaN, 1, 2)).toEqual([]);
    expect(recommendMealSet(buckets, 100, 1, 2)).toEqual([same]);
  });
});
