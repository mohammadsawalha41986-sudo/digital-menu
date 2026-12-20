import type { CollectionId } from './sabah/collections';
import type { TextSection } from '@/lib/menu-text';
import { salePrice, percentOff, parsePercent, type DiscountMode } from '@/lib/discount';
import { parsePriceToMinor, minorUnitDigits } from '@/lib/money';
import { menuTone, type BrandTokens } from '@/design/brand';
import type { SabahAppProps } from './sabah/SabahApp';
import type { MenuCategory, MenuItem } from './sabah/data/menuData';
import type { MenuOffer } from './sabah/context';
import { readStorefrontConfig, type StorefrontConfig } from './sabah/storefront-config';

export type MenuDraft = {
  planFocus?: string;
  collection?: CollectionId;
  pasted?: TextSection[];
  position?: number;
  tagEdit?: { ids: string[]; add: boolean; tags: string[] };
  branch?: NonNullable<SabahAppProps['branches']>[number];
  channel?: NonNullable<SabahAppProps['deliveryChannels']>[number];
  loyalty?: SabahAppProps['loyalty'] | null;
  visibility?: { prices: boolean; images: boolean; calories: boolean };
  dishes?: Array<Partial<MenuItem> & { id: string }>;
  adjustment?: { ids: string[]; kind: string; amount: number };
  move?: { ids: string[]; to: string };
  offerImage?: { key: string; image?: string };
  order?: string[];
  intervalMs?: number;
  welcomeImage?: string;
  focal?: { image: string; position: string };
  choices?: { ids: string[]; group: NonNullable<MenuItem['choices']>[number] };
  deliveryKm?: number;

  discount?: { ids: string[]; mode: DiscountMode; enabled: boolean; value: string };
  config?: Partial<StorefrontConfig>;
  layout?: SabahAppProps['imageLayout'];
  restaurant?: Partial<NonNullable<SabahAppProps['restaurantInfo']>>;
  category?: Partial<MenuCategory> & { id: string };
  dish?: Partial<MenuItem> & { id: string; sectionName?: string };
  offer?: MenuOffer;
  offerOrder?: string[];
  featured?: string[];
  slide?: NonNullable<SabahAppProps['slides']>[number];
  logo?: string | null;
  brand?: BrandTokens;
  hidden?: boolean;
  focus?:
    | 'navigation'
    | 'offers'
    | 'hero'
    | 'channels'
    | 'location'
    | 'menu'
    | 'footer'
    | 'loyalty'
    | 'delivery'
    | 'welcome';
};

// Only the authenticated preview uses these transient overrides. The original
// props remain intact so clearing a draft restores the server snapshot.
export function previewProps(base: SabahAppProps, draft: MenuDraft): SabahAppProps {
  const next = { ...base };
  if (draft.intervalMs) next.heroIntervalMs = draft.intervalMs;
  if (draft.welcomeImage) next.welcome = { url: draft.welcomeImage, altAr: null, altEn: null };
  if (draft.logo !== undefined) next.logoUrl = draft.logo;
  if (draft.order?.length) next.sectionOrder = draft.order;
  if (draft.loyalty !== undefined) next.loyalty = draft.loyalty ?? undefined;
  if (draft.branch) {
    const branch = draft.branch;
    const existing = base.branches?.find((b) => b.key === branch.key);
    const branches = base.branches ?? [];
    next.branches = draft.hidden
      ? branches.filter((b) => b !== existing)
      : existing
        ? branches.map((b) => (b === existing ? { ...b, ...branch } : b))
        : [...branches, branch];
    next.branchKey = draft.hidden ? undefined : branch.key;
  }
  if (draft.channel) {
    const rest = base.deliveryChannels?.filter((c) => c.channel !== draft.channel?.channel) ?? [];
    next.deliveryChannels = draft.hidden ? rest : [draft.channel, ...rest];
  }
  if (draft.offerImage)
    next.offers = base.offers?.map((o) =>
      o.key === draft.offerImage?.key ? { ...o, image: draft.offerImage?.image, imageSrcSet: undefined } : o,
    );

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
  if (draft.restaurant && base.restaurantInfo && !(draft.branch && draft.hidden))
    next.restaurantInfo = {
      ...base.restaurantInfo,
      ...draft.restaurant,
      delivery: { ...base.restaurantInfo.delivery, ...draft.restaurant.delivery },
    };
  const categories = base.menuCategories ?? [];
  const items = base.menuItems ?? [];
  const { category, dish, offer } = draft;
  if (draft.choices) {
    const { ids, group } = draft.choices;
    next.menuItems = items.map((item) => {
      const choices = item.choices ?? [];
      const linked = ids.includes(item.id) && group.options.length > 0;
      const existing = choices.some((c) => c.key === group.key);
      if (!linked && !existing) return item;
      return {
        ...item,
        choices: !linked
          ? choices.filter((c) => c.key !== group.key)
          : existing
            ? choices.map((c) => (c.key === group.key ? group : c))
            : [...choices, group],
      };
    });
  }
  if (draft.pasted) {
    const groups = [...categories];
    const dishes = [...items];
    for (const [index, section] of draft.pasted.entries()) {
      const group = groups.find((c) => c.nameAr === section.name || c.nameEn === section.name);
      const categoryId = group?.id ?? 'draft-paste-' + index;
      if (!group) groups.push({ id: categoryId, nameAr: section.name, nameEn: section.name, icon: '🍽️' });
      for (const row of section.dishes) {
        const existing = dishes.findIndex(
          (i) => i.categoryId === categoryId && (i.nameAr === row.name || i.nameEn === row.name),
        );
        const before = dishes[existing];
        const item = {
          ...before,
          categoryId,
          id: before?.id ?? 'draft-line-' + row.line,
          nameAr: before?.nameAr ?? row.name,
          nameEn: before?.nameEn ?? row.name,
          price: Number(row.price),
          noPrice: false,
          sale: undefined,
          descriptionAr: row.description ?? before?.descriptionAr,
          descriptionEn: row.description ?? before?.descriptionEn,
        };
        if (existing < 0) dishes.push(item);
        else dishes[existing] = item;
      }
    }
    next.menuCategories = groups;
    next.menuItems = dishes;
  }
  if (draft.tagEdit) {
    const { ids, add, tags } = draft.tagEdit;
    next.menuItems = items.map((item) => {
      if (!ids.includes(item.id)) return item;
      const updated = add
        ? [...new Set([...(item.tags ?? []), ...tags])]
        : (item.tags ?? []).filter((t) => !tags.includes(t));
      return {
        ...item,
        tags: updated,
        isNew: updated.includes('new'),
        isPopular: updated.includes('popular'),
      };
    });
  }
  if (draft.move) {
    const { ids, to } = draft.move;
    next.menuItems = items.map((i) => (ids.includes(i.id) ? { ...i, categoryId: to } : i));
  }
  if (draft.dishes) {
    const changes = new Map(draft.dishes.map((d) => [d.id, d]));
    next.menuItems = draft.hidden
      ? items.filter((i) => !changes.has(i.id))
      : items.map((i) => (changes.has(i.id) ? { ...i, ...changes.get(i.id) } : i));
  }
  if (draft.adjustment) {
    const { ids, kind, amount } = draft.adjustment;
    const factor = 10 ** minorUnitDigits(base.restaurantInfo?.currency ?? 'SAR');
    next.menuItems = items.map((i) => {
      if (!ids.includes(i.id) || i.noPrice) return i;
      const original = i.sale?.originalPrice ?? i.price;
      const changed = kind === 'percent' ? original * (1 + amount / 100) : original + amount;
      return changed >= 0 ? { ...i, price: Math.round(changed * factor) / factor, sale: undefined } : i;
    });
  }
  if (draft.focal) {
    const { image, position } = draft.focal;
    next.menuItems = items.map((i) => (i.image === image ? { ...i, imagePosition: position } : i));
    next.menuCategories = categories.map((c) => (c.image === image ? { ...c, imagePosition: position } : c));
    next.slides = base.slides?.map((s) =>
      s.image === image ? { ...s, imagePosition: position, imageMobilePosition: position } : s,
    );
  }
  if (draft.visibility) {
    const { prices, images, calories } = draft.visibility;
    if (!images)
      next.menuCategories = categories.map((c) => ({
        ...c,
        image: undefined,
        imageSrcSet: undefined,
        sectionBanner: undefined,
        fallbackImage: undefined,
      }));
    next.menuItems = items.map((i) => ({
      ...i,
      noPrice: !prices || i.noPrice,
      sale: prices ? i.sale : undefined,
      image: images ? i.image : undefined,
      imageSrcSet: images ? i.imageSrcSet : undefined,
      calories: calories ? i.calories : undefined,
    }));
  }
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
    const order = draft.offerOrder;
    if (order) next.offers.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    // Custom banners take priority over automatic offer slides on the storefront.
    if (!base.slides?.some((slide) => slide.id.startsWith('banner:'))) {
      const featured = new Set(draft.featured);
      const slides = next.offers
        .filter((o) => o.image)
        .sort((a, b) => Number(featured.has(b.key)) - Number(featured.has(a.key)))
        .slice(0, 3)
        .map((o) => ({
          id: 'offer:' + o.key,
          headlineAr: o.titleAr,
          headlineEn: o.titleEn,
          subtitleAr: o.descriptionAr,
          subtitleEn: o.descriptionEn,
          tagAr: o.discountPercent ? 'خصم ' + o.discountPercent + '%' : 'عرض',
          tagEn: o.discountPercent ? o.discountPercent + '% off' : 'Offer',
          price: o.price ?? 0,
          image: o.image!,
          imageSrcSet: o.imageSrcSet,
        }));
      const dishes = base.slides?.filter((slide) => !slide.id.startsWith('offer:')) ?? [];
      next.slides = [...slides, ...dishes].slice(0, 6);
      if (!next.slides.length && base.slides?.length) {
        next.slides = [
          {
            id: 'empty',
            headlineAr: base.restaurantInfo?.nameAr ?? '',
            headlineEn: base.restaurantInfo?.nameEn ?? '',
            image: '',
            tagAr: '',
            tagEn: '',
            price: 0,
            subtitleAr: '',
            subtitleEn: '',
          },
        ];
      }
    }
  }
  if (!draft.hidden && draft.position !== undefined) {
    const position = draft.position;
    function place<T>(rows: T[], matches: (row: T) => boolean) {
      const target = rows.find(matches);
      const result = rows.filter((row) => row !== target);
      if (target) result.splice(position, 0, target);
      return result;
    }
    if (draft.branch && next.branches)
      next.branches = place(next.branches, (b) => b.key === draft.branch?.key);
    if (category && next.menuCategories)
      next.menuCategories = place(next.menuCategories, (c) => c.id === category.id);
    if (dish && next.menuItems) {
      const section = next.menuItems.find((item) => item.id === dish.id)?.categoryId;
      const sorted = place(
        next.menuItems.filter((item) => item.categoryId === section),
        (item) => item.id === dish.id,
      );
      let i = 0;
      next.menuItems = next.menuItems.map((item) => (item.categoryId === section ? sorted[i++]! : item));
    }
  }
  return next;
}
