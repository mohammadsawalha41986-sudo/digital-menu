export type QuickMenuFilter = 'all' | 'popular' | 'offers' | 'spicy' | 'new' | 'budget';

type FilterableDish = {
  price: number;
  noPrice?: boolean;
  isUnavailable?: boolean;
  isPopular?: boolean;
  isOffer?: boolean;
  isSpicyOption?: boolean;
  isNew?: boolean;
};

/** Accept Latin, Arabic-Indic and Eastern Arabic-Indic decimal input, not grouping or exponent notation. */
export function parseMenuBudget(raw: string): number | null {
  const normalized = raw.trim()
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0))
    .replace('٫', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value <= 1_000_000 ? value : null;
}

/** Display-only filter. It never changes a dish, its price, or the checkout calculation. */
export function matchesQuickMenuFilter(item: FilterableDish, filter: QuickMenuFilter, maxPrice: number | null): boolean {
  switch (filter) {
    case 'all': return true;
    case 'popular': return Boolean(item.isPopular);
    case 'offers': return Boolean(item.isOffer);
    case 'spicy': return Boolean(item.isSpicyOption);
    case 'new': return Boolean(item.isNew && !item.isUnavailable);
    case 'budget': return maxPrice !== null && Number.isFinite(maxPrice) && maxPrice >= 0
      && !item.isUnavailable && !item.noPrice && Number.isFinite(item.price)
      && item.price >= 0 && item.price <= maxPrice;
  }
}
