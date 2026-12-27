import { describe, expect, it } from 'vitest';
import { matchesQuickMenuFilter, parseMenuBudget } from '../../src/templates/street-food/sabah/quick-menu-filter';

describe('quick menu filters', () => {
  it('accepts Arabic and Latin decimal budgets', () => {
    expect(parseMenuBudget(' ٢٥٫٥٠ ')).toBe(25.5);
    expect(parseMenuBudget('۲۵')).toBe(25);
    expect(parseMenuBudget('25.50')).toBe(25.5);
    expect(parseMenuBudget('0')).toBe(0);
  });
  it('rejects invalid or ambiguous prices', () => {
    for (const value of ['', '١٬٥٠٠', '-1', '1e3', 'Infinity', '2.1234', '1000001']) {
      expect(parseMenuBudget(value)).toBeNull();
    }
  });
  it('filters by inclusive current displayed price without changing the item', () => {
    const item = Object.freeze({ price: 25 });
    expect(matchesQuickMenuFilter(item, 'budget', 25)).toBe(true);
    expect(matchesQuickMenuFilter(item, 'budget', 24.99)).toBe(false);
    expect(item.price).toBe(25);
  });
  it('does not show unpriced, unavailable, invalid prices or invalid budgets in budget results', () => {
    for (const item of [{price: 0, noPrice: true}, {price: 10, isUnavailable: true}, {price: NaN}, {price: -1}]) {
      expect(matchesQuickMenuFilter(item, 'budget', 30)).toBe(false);
    }
    expect(matchesQuickMenuFilter({price: 1}, 'budget', null)).toBe(false);
  });
  it('uses the existing new flag and keeps previous filters unchanged', () => {
    expect(matchesQuickMenuFilter({price: 2, isNew: true}, 'new', null)).toBe(true);
    expect(matchesQuickMenuFilter({price: 2, isNew: true, isUnavailable: true}, 'new', null)).toBe(false);
    expect(matchesQuickMenuFilter({price: 2}, 'new', null)).toBe(false);
    expect(matchesQuickMenuFilter({price: 2, isOffer: true}, 'offers', null)).toBe(true);
    expect(matchesQuickMenuFilter({price: 2, isPopular: true}, 'popular', null)).toBe(true);
    expect(matchesQuickMenuFilter({price: 2, isSpicyOption: true}, 'spicy', null)).toBe(true);
    expect(matchesQuickMenuFilter({price: 2, isUnavailable: true}, 'all', null)).toBe(true);
  });
});
