import { salePrice, percentOff, parsePercent, type DiscountMode } from '@/lib/discount';
import { parsePriceToMinor, minorUnitDigits } from '@/lib/money';
import { menuTone, type BrandTokens } from '@/design/brand';
import type { SabahAppProps } from './sabah/SabahApp';
import type { MenuCategory, MenuItem } from './sabah/data/menuData';
import type { MenuOffer } from './sabah/context';
import { readStorefrontConfig, type StorefrontConfig } from './sabah/storefront-config';

export type MenuDraft = {
  discount?: { ids: string[]; mode: DiscountMode; enabled: boolean; value: string };
  config?: Partial<StorefrontConfig>;
  layout?: SabahAppProps['imageLayout'];
  restaurant?: Partial<NonNullable<SabahAppProps['restaurantInfo']>>;
  category?: Partial<MenuCategory> & { id: string };
  dish?: Partial<MenuItem> & { id: string; sectionName?: string };
  offer?: MenuOffer;
  slide?: NonNullable<SabahAppProps['slides']>[number];
  logo?: string;
  brand?: BrandTokens;
  hidden?: boolean;
  focus?: 'navigation' | 'offers' | 'hero';
};

// Only the authenticated preview uses these transient overrides. The original
// props remain intact so clearing a draft restores the server snapshot.
export function previewProps(base: SabahAppProps, draft: MenuDraft): SabahAppProps {
  const next = { ...base };
  if (draft.logo) next.logoUrl = draft.logo;
  if (draft.slide) {
    const remaining = base.slides?.filter((s) => s.id !== draft.slide?.id);
    next.slides = !draft.hidden
      ? [draft.slide]
      : remaining?.length
        ? remaining
        : [
            {
              id: '',
              price: 0,
              image: '',
              tagAr: '',
              tagEn: '',
              headlineAr: base.restaurantInfo?.nameAr ?? '',
              headlineEn: base.restaurantInfo?.nameEn ?? '',
              subtitleAr: '',
              subtitleEn: '',
            },
          ];
  }
  if (draft.brand) {
    const b = draft.brand;
    next.tone = menuTone(b);
    next.brandColors = { colorPrimary: b.colorPrimary, colorAccent: b.colorAccent };
    next.customColors = { page: !!b.menuPage, card: !!b.menuCard, price: !!b.menuPrice };
    next.imageShape = b.imageShape === 'square' || b.imageShape === 'portrait' ? b.imageShape : 'landscape';
    next.backgroundStyle = b.backgroundStyle;
    next.dishEffect = b.dishEffect;
    next.heroEffect = b.heroEffect;
    next.sectionOrder = b.sectionOrder;
    next.offersInsideMenu = b.offersInsideMenu;
  }
  if (draft.config)
    next.storefrontConfig = readStorefrontConfig({ ...base.storefrontConfig, ...draft.config });
  if (draft.layout) next.imageLayout = draft.layout;
  if (draft.restaurant && base.restaurantInfo)
    next.restaurantInfo = { ...base.restaurantInfo, ...draft.restaurant };
  const categories = base.menuCategories ?? [];
  const items = base.menuItems ?? [];
  const { category, dish, offer } = draft;
  if (draft.discount) {
    const { ids, mode, enabled, value } = draft.discount;
    const currency = base.restaurantInfo?.currency ?? 'SAR';
    const factor = 10 ** minorUnitDigits(currency);
    const input = mode === 'PERCENT' ? parsePercent(value) : parsePriceToMinor(value, currency);
    next.menuItems = items.map((item) => {
      if (!ids.includes(item.id) || item.noPrice) return item;
      const originalPrice = item.sale?.originalPrice ?? item.price;
      const minor = Math.round(originalPrice * factor);
      const result = enabled ? salePrice(minor, mode, input) : null;
      if (result === null) return { ...item, price: originalPrice, sale: undefined };
      return {
        ...item,
        price: result / factor,
        sale: {
          originalPrice,
          percent: percentOff(minor, result),
          saving: (minor - result) / factor,
          sortOrder: 0,
        },
      };
    });
  }
  if (category) {
    const existing = categories.find((c) => c.id === category.id);
    if (draft.hidden) {
      next.menuCategories = categories.filter((c) => c !== existing);
      next.menuItems = items.filter((i) => i.categoryId !== category.id);
    } else {
      const updated = { icon: '🍽️', nameAr: '', nameEn: '', ...existing, ...category };
      updated.nameEn ||= updated.nameAr;
      next.menuCategories = existing
        ? categories.map((c) => (c === existing ? updated : c))
        : [updated, ...categories];
    }
  }
  if (dish) {
    const existing = items.find((i) => i.id === dish.id);
    const section = categories.find((c) => c.id === dish.categoryId);
    const updated = {
      nameAr: '',
      nameEn: '',
      price: 0,
      ...existing,
      ...dish,
      categoryId: section?.id ?? existing?.categoryId ?? categories[0]?.id ?? 'draft-section',
    };
    updated.nameEn ||= updated.nameAr;
    if ((!categories.length || dish.sectionName) && !draft.hidden) {
      updated.categoryId = 'draft-section';
      next.menuCategories = [
        {
          id: updated.categoryId,
          nameAr: dish.sectionName ?? '',
          nameEn: dish.sectionName ?? '',
          icon: '🍽️',
        },
        ...categories,
      ];
    }
    next.menuItems = draft.hidden
      ? items.filter((i) => i !== existing)
      : existing
        ? items.map((i) => (i === existing ? updated : i))
        : [updated, ...items];
  }
  if (offer) {
    const others = (base.offers ?? []).filter((o) => o.key !== offer.key);
    const previous = base.offers?.find((o) => o.key === offer.key);
    next.offers = draft.hidden ? others : [{ ...previous, ...offer }, ...others];
  }
  return next;
}
