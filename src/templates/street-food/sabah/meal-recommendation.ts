import type { MenuItem } from './data/menuData';

export type ComboBuckets = { mains: MenuItem[]; sides: MenuItem[]; drinks: MenuItem[] };

/** A fixed-price line safe to add without bypassing the normal dish customization. */
export function isSimpleComboItem(item: MenuItem): boolean {
  return !item.isUnavailable && !item.noPrice && Number.isFinite(item.price) && item.price > 0
    && !(item.choices?.length) && !(item.options?.length);
}

/** Suggest identical meal sets using exact catalog prices. No dietary or serving-size claims. */
export function recommendMealSet(buckets: ComboBuckets, budget: number, sets: number, digits: number): MenuItem[] {
  if (!Number.isFinite(budget) || budget <= 0 || !Number.isInteger(sets) || sets < 1 || sets > 8) return [];
  const factor = 10 ** digits;
  const allowance = Math.floor((Math.round(budget * factor)) / sets);
  const mains = buckets.mains.filter(isSimpleComboItem);
  const sides = [null, ...buckets.sides.filter(isSimpleComboItem)];
  const drinks = [null, ...buckets.drinks.filter(isSimpleComboItem)];
  let best: MenuItem[] = [];
  let bestPopular = -1;
  let bestCost = Infinity;
  for (const main of mains) for (const side of sides) for (const drink of drinks) {
    const selected = [main, side, drink].filter((item): item is MenuItem => item !== null);
    if (new Set(selected.map(item => item.id)).size !== selected.length) continue;
    const cost = selected.reduce((sum, item) => sum + Math.round(item.price * factor), 0);
    if (cost > allowance) continue;
    const popular = selected.filter(item => item.isPopular).length;
    if (selected.length > best.length ||
      (selected.length === best.length && (popular > bestPopular || (popular === bestPopular && cost < bestCost)))) {
      best = selected;
      bestPopular = popular;
      bestCost = cost;
    }
  }
  return best;
}
