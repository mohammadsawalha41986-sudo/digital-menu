export const DAILY_OFFER_MODES = ['grid', 'carousel', 'list', 'large'] as const;
export const DAILY_OFFER_ORDERS = ['manual', 'price-up', 'price-down', 'discount'] as const;
export type DailyOfferMode = typeof DAILY_OFFER_MODES[number];
export type DailyOfferOrder = typeof DAILY_OFFER_ORDERS[number];

export interface DailyOfferLayout {
  mobile: DailyOfferMode;
  tablet: DailyOfferMode;
  desktop: DailyOfferMode;
  mobileColumns: number;
  tabletColumns: number;
  desktopColumns: number;
  shape: 'square' | 'landscape' | 'portrait';
  fit: 'contain' | 'cover';
  order: DailyOfferOrder;
  visible: boolean;
}

const option = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? value as T : fallback;
const columns = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;

export function readDailyOfferLayout(value: unknown): DailyOfferLayout {
  const v = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
  return {
    mobile: option(v.mobile, DAILY_OFFER_MODES, 'grid'),
    tablet: option(v.tablet, DAILY_OFFER_MODES, 'grid'),
    desktop: option(v.desktop, DAILY_OFFER_MODES, 'grid'),
    mobileColumns: columns(v.mobileColumns,1,3,2),
    tabletColumns: columns(v.tabletColumns,1,4,3),
    desktopColumns: columns(v.desktopColumns,1,6,4),
    shape: option(v.shape, ['square','landscape','portrait'], 'square'),
    fit: option(v.fit,['contain','cover'],'contain'),
    order: option(v.order,DAILY_OFFER_ORDERS,'manual'),
    visible: v.visible !== false,
  };
}

export function orderDailyOffers<T extends { price?: number; originalPrice?: number }>(offers: readonly T[], order: DailyOfferOrder): T[] {
  const result = [...offers];
  if (order === 'manual') return result;
  const rank = (o: T) => {
    if (o.price === undefined || !Number.isFinite(o.price)) return Infinity;
    if (order === 'price-up') return o.price;
    if (order === 'price-down') return -o.price;
    return o.originalPrice && o.originalPrice > o.price ? -(o.originalPrice-o.price)/o.originalPrice : 0;
  };
  return result.sort((a,b) => rank(a) - rank(b));
}

export function dailyOfferLayoutFromForm(data: FormData): DailyOfferLayout {
  return readDailyOfferLayout({
    mobile:data.get('mobile'),tablet:data.get('tablet'),desktop:data.get('desktop'),
    mobileColumns:Number(data.get('mobileColumns')),tabletColumns:Number(data.get('tabletColumns')),desktopColumns:Number(data.get('desktopColumns')),
    shape:data.get('shape'),fit:data.get('fit'),order:data.get('order'),visible:data.getAll('visible').some(value => value === 'true' || value === 'on'),
  });
}
