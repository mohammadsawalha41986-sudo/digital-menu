import { categoryKey } from './sabah/section-plan';
import type { OfferSort } from '@/lib/discount';
import { effectiveRole, suggestionsFor } from '@/lib/upsell';
import { minorUnitDigits } from '@/lib/money';
import type { PublicHeroBanner, PublicOffer, PublicProfile } from '@/server/profile/types';
import type {
  MenuCategory,
  MenuItem,
  RestaurantInfo,
} from './sabah/data/menuData';
import type { HeroSlide, MenuOffer } from './sabah/context';
import { isSectionStyle, readDeviceSectionStyles, readSectionBannerPosition } from './sabah/section-layout';

/**
 * Map the platform's `PublicProfile` shape into the shape the Sabah El Lail
 * reference app expects.
 *
 * The app was authored against a hand-written `menuData.ts` with items keyed
 * by stable string ids and categories identified by `categoryId`. The
 * platform's menus use nested categories with their own items. This function
 * flattens that structure and translates the fields, so the app renders any
 * restaurant whose template is `street-food` through its own composition
 * — hero, chip rail, grid, cart, reviews, maps and all — reading from the
 * live database rather than from the bundled fixture.
 *
 * Fields the app expects but the platform does not model (reviewCount,
 * rating, service options text, opening hours string) use thin, honest
 * fallbacks derived from what IS modelled, labelled as such.
 */
export function profileToSabah(profile: PublicProfile, includeEmpty = false): {
  restaurantInfo: RestaurantInfo;
  menuCategories: MenuCategory[];
  menuItems: MenuItem[];
  logoUrl: string | null;
  /** The restaurant's welcome figure, or null when it has none. */
  welcome: { url: string; altAr: string | null; altEn: string | null } | null;
  slides: HeroSlide[];
  /** How long each hero slide stays, chosen by the restaurant. */
  heroIntervalMs: number;
  offers: MenuOffer[];
  /** How the automatic offers section orders discounted dishes. */
  offersSort: OfferSort;
  /** When a discount or banner next starts or ends (ISO), or null. */
  offersRefreshAt: string | null;
} {
  const categoriesAll = profile.menus.flatMap((menu) =>
    menu.categories.map((category) => ({
      id: category.key,
      planKey: categoryKey(menu.key,category.key),
      nameAr: category.nameAr,
      nameEn: category.nameEn ?? category.nameAr,
      icon: 'Utensils',
      image: category.image?.url ?? undefined,
      imagePosition: category.image?.objectPosition,
      imageSrcSet: category.image?.srcSet ?? undefined,
      descriptionAr: category.descriptionAr ?? undefined,
      descriptionEn: category.descriptionEn ?? category.descriptionAr ?? undefined,
      displayStyle: isSectionStyle(category.displayStyle) ? category.displayStyle : 'auto',
      deviceStyles: readDeviceSectionStyles(category.deviceStyles),
      sectionBanner: category.sectionBanner ? {
        image: category.sectionBanner.url,
        srcSet: category.sectionBanner.srcSet ?? undefined,
        altAr: category.sectionBanner.altAr ?? category.nameAr,
        altEn: category.sectionBanner.altEn ?? category.nameEn ?? category.nameAr,
        position: readSectionBannerPosition(category.sectionBannerPosition),
      } : undefined,
    })),
  );

  // Minor units to a decimal amount in the restaurant's own currency: three
  // decimals for KWD, BHD and OMR, two elsewhere.
  const toAmount = (minor: number | null) => (minor ?? 0) / 10 ** minorUnitDigits(profile.currency);

  const itemsAll: MenuItem[] = profile.menus.flatMap((menu) =>
    menu.categories.flatMap((category) =>
      // Unavailable dishes stay on the menu, marked, rather than vanishing
      // (master spec §83): a regular looking for one learns it is out today.
      category.items
        .map((item) => ({
          id: item.code,
          nameAr: item.nameAr,
          nameEn: item.nameEn ?? item.nameAr,
          categoryId: category.key,
          planKey: categoryKey(menu.key,category.key),
          price: toAmount(item.priceMinor),
          calories: item.calories ?? undefined,
          descriptionAr: item.descriptionAr ?? undefined,
          descriptionEn: item.descriptionEn ?? item.descriptionAr ?? undefined,
          ingredientsAr: item.ingredientsAr ?? undefined,
          ingredientsEn: item.ingredientsEn ?? undefined,
          allergens: item.allergens,
          image: item.image?.url ?? undefined,
          imageSrcSet: item.image?.srcSet ?? undefined,
          imagePosition: item.image?.objectPosition,
          isPopular: item.isFeatured,
          isOffer: (item.tags?.includes('offer') ?? false) || Boolean(item.discount),
          sale: item.discount
            ? {
                originalPrice: toAmount(item.discount.originalMinor),
                percent: item.discount.percent,
                saving: toAmount(item.discount.savingMinor),
                startsAt: item.discount.startsAt ?? undefined,
                endsAt: item.discount.endsAt ?? undefined,
                sortOrder: item.discount.sortOrder,
                updatedAt: item.discount.updatedAt ?? undefined,
              }
            : undefined,
          isSpicyOption: item.tags?.includes('spicy') ?? false,
          isUnavailable: item.isUnavailable,
          // No price stored: shown without one, never as 0.00 (GOALS I9).
          noPrice: item.priceMinor === null,
          pairsWith: item.pairsWith,
          tags: item.tags,
          isNew: item.tags?.includes('new') ?? false,
          gallery: item.gallery?.length ? item.gallery.map((g) => g.url) : undefined,
          choices: (item.modifiers ?? []).map((group) => ({
            key: group.key,
            nameAr: group.nameAr,
            nameEn: group.nameEn ?? group.nameAr,
            descriptionAr: group.descriptionAr ?? undefined,
            descriptionEn: group.descriptionEn ?? group.descriptionAr ?? undefined,
            min: group.minSelect,
            max: group.maxSelect,
            options: group.options.map((option) => ({
              key: option.key,
              nameAr: option.nameAr,
              nameEn: option.nameEn ?? option.nameAr,
              price: toAmount(option.priceDeltaMinor),
              calories: option.caloriesDelta ?? null,
              maxQty: option.maxQty ?? 1,
              isDefault: option.isDefault,
            })),
          })),
        })),
    ),
  );

  // Automatic suggestions: a dish with no picks of its own is offered the
  // dishes its section's role calls for (src/lib/upsell.ts). Manual picks win.
  const roleOfSection = new Map(
    profile.menus.flatMap((menu) =>
      menu.categories.map(
        (category) =>
          [category.key, effectiveRole(category.role, category.key, category.nameAr, category.nameEn)] as const,
      ),
    ),
  );
  const autoOn = profile.autoUpsell ?? true;
  const pool = itemsAll.map((item, index) => ({
    id: item.id,
    role: roleOfSection.get(item.categoryId) ?? 'OTHER',
    featured: Boolean(item.isPopular),
    order: index,
    orderable: !item.isUnavailable && !item.noPrice,
  }));
  // Each dish carries its section's role, so the dish sheet and the cart can
  // group what they suggest into drinks, sides, desserts and popular dishes.
  const menuItems: MenuItem[] = itemsAll.map((item) => {
    const role = roleOfSection.get(item.categoryId) ?? 'OTHER';
    const withRole: MenuItem = { ...item, role };
    return (item.pairsWith?.length ?? 0) > 0 || !autoOn
      ? withRole
      : { ...withRole, pairsWith: suggestionsFor({ id: item.id, role }, pool) };
  });

  // Keep only categories that actually have items — the app hides empty
  // sections anyway, but a chip rail chip pointing at no items reads broken.
  const nonEmptyCategoryKeys = new Set(itemsAll.map((item) => item.categoryId));
  const menuCategories = categoriesAll.filter((category) =>
    includeEmpty || nonEmptyCategoryKeys.has(category.id),
  );

  const whatsapp = profile.contact.whatsapp?.replace(/[^0-9]/g, '') ?? '';
  const phone = profile.contact.phone?.replace(/[^0-9+]/g, '') ?? '';
  const nameAr = profile.nameAr;
  const nameEn = profile.nameEn ?? profile.nameAr;

  const restaurantInfo: RestaurantInfo = {
    nameAr,
    nameEn,
    sloganAr: profile.descriptionAr ?? '',
    sloganEn: profile.descriptionEn ?? profile.descriptionAr ?? '',
    phone,
    phoneFormatted: phone,
    whatsappNumber: whatsapp,
    delivery: {
      directOrder: profile.delivery?.directOrder,
      origin: profile.delivery?.origin ?? null,
      zones: (profile.delivery?.zones ?? []).map(({ feeMinor, ...zone }) => ({ ...zone, fee: toAmount(feeMinor) })),
    },
    offersSignup: profile.offersSignup === true,
    addressAr: profile.contact.addressAr ?? '',
    addressEn: profile.contact.addressEn ?? profile.contact.addressAr ?? '',
    // Landmark text is a Sabah-specific nicety that the platform does not
    // model yet; leave it blank rather than invent one.
    landmarkAr: '',
    landmarkEn: '',
    city: '',
    // Reviews are not in the public profile shape today — the UI falls back
    // to zero so the card can hide its number instead of printing a lie.
    rating: 0,
    reviewCount: 0,
    // Without a stored map link, a search for the restaurant's own name and
    // address is still an honest way to find it.
    googleMapsUrl:
      profile.contact.googleMapsUrl ??
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        [nameAr, profile.contact.addressAr].filter(Boolean).join(' '),
      )}`,
    openingHoursAr: '',
    openingHoursEn: '',
    serviceOptionsAr: [],
    serviceOptionsEn: [],
    currency: profile.currency,
    workingHours: profile.contact.workingHours,
    socials: (['instagram', 'tiktok', 'facebook', 'youtube', 'linkedin', 'website'] as const).flatMap((key) => {
      const url = profile.contact[key];
      return url ? [{ key, url }] : [];
    }),
  };

  return {
    restaurantInfo,
    menuCategories,
    menuItems,
    logoUrl: profile.logo?.url ?? null,
    welcome: profile.welcome
      ? { url: profile.welcome.url, altAr: profile.welcome.altAr, altEn: profile.welcome.altEn }
      : null,
    offers: menuOffers(profile.offers, toAmount),
    // The restaurant's own banners, when it has chosen any, are the hero;
    // otherwise it is built from its offers and photographed dishes.
    slides:
      (profile.heroBanners ?? []).length > 0
        ? bannerSlides(profile.heroBanners)
        : [
            ...offerSlides(profile.offers, toAmount),
            ...buildSlides(restaurantInfo, itemsAll.filter((item) => !item.isUnavailable)),
          ].slice(0, 6),
    heroIntervalMs: Math.min(15, Math.max(3, profile.heroIntervalSec ?? 6)) * 1000,
    offersSort: profile.offersSort ?? 'PERCENT',
    offersRefreshAt: [profile.offersRefreshAt, profile.heroRefreshAt, ...profile.offers.map(offer => offer.endsAt ? new Date(offer.endsAt).toISOString() : null)]
      .filter((boundary): boundary is string => Boolean(boundary)).sort()[0] ?? null,
  };
}

/**
 * Hero slides come from the restaurant's own dishes: featured ones with a
 * photo first, then any other photographed dish, four at most. A restaurant
 * with no photographs gets one slide carrying its own name and description
 * over a plain background — never another restaurant's food.
 */
function buildSlides(info: RestaurantInfo, items: MenuItem[]): HeroSlide[] {
  const photographed = items.filter((item) => item.image);
  const ordered = [
    ...photographed.filter((item) => item.isPopular),
    ...photographed.filter((item) => !item.isPopular),
  ].slice(0, 4);

  if (ordered.length === 0) {
    return [
      {
        id: '',
        tagAr: '',
        tagEn: '',
        headlineAr: info.nameAr,
        headlineEn: info.nameEn,
        subtitleAr: info.sloganAr,
        subtitleEn: info.sloganEn,
        price: 0,
        image: '',
      },
    ];
  }

  return ordered.map((item) => ({
    id: item.id,
    tagAr: item.isPopular ? 'طبق مميز' : '',
    tagEn: item.isPopular ? 'Featured' : '',
    headlineAr: item.nameAr,
    headlineEn: item.nameEn,
    subtitleAr: item.descriptionAr ?? '',
    subtitleEn: item.descriptionEn ?? '',
    price: item.price,
    calories: item.calories,
    image: item.image ?? '',
    imageSrcSet: item.imageSrcSet,
    imagePosition: item.imagePosition,
  }));
}

/**
 * The restaurant's own offers lead the hero, ahead of dishes: an offer is what
 * the owner most wants a visitor to see first. Only offers with a photograph
 * qualify — the hero is a picture — and expired ones are dropped.
 */
function offerSlides(offers: PublicOffer[], toAmount: (minor: number | null) => number): HeroSlide[] {
  const now = Date.now();

  return offers
    .filter((offer) => offer.image && (!offer.endsAt || new Date(offer.endsAt).getTime() > now))
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured))
    .slice(0, 3)
    .map((offer) => ({
      id: `offer:${offer.key}`,
      tagAr: offer.discountPercent ? `خصم ${offer.discountPercent}%` : 'عرض',
      tagEn: offer.discountPercent ? `${offer.discountPercent}% off` : 'Offer',
      headlineAr: offer.titleAr,
      headlineEn: offer.titleEn ?? offer.titleAr,
      subtitleAr: offer.descriptionAr ?? '',
      subtitleEn: offer.descriptionEn ?? offer.descriptionAr ?? '',
      price: offer.offerPriceMinor === null ? 0 : toAmount(offer.offerPriceMinor),
      image: offer.image?.url ?? '',
      imageSrcSet: offer.image?.srcSet ?? undefined,
      imagePosition: offer.image?.objectPosition,
    }));
}

function bannerSlides(banners: PublicHeroBanner[]): HeroSlide[] {
  return banners.map((banner) => ({
    aspect:
      banner.image?.width && banner.image?.height ? banner.image.width / banner.image.height : undefined,
    id: `banner:${banner.id}`,
    tagAr: '',
    tagEn: '',
    headlineAr: banner.headingAr ?? '',
    headlineEn: banner.headingEn ?? banner.headingAr ?? '',
    subtitleAr: banner.subheadingAr ?? '',
    subtitleEn: banner.subheadingEn ?? banner.subheadingAr ?? '',
    price: 0,
    image: banner.image.url,
    imageSrcSet: banner.image.srcSet ?? undefined,
    imagePosition: banner.image.objectPosition,
    imageMobilePosition: banner.mobilePosition,
    overlay: banner.overlay,
    ctaLabelAr: banner.ctaLabelAr ?? undefined,
    ctaLabelEn: banner.ctaLabelEn ?? banner.ctaLabelAr ?? undefined,
    ctaUrl: banner.ctaUrl ?? undefined,
  }));
}

/** Every current offer, photographed or not, for the strip mid-menu. */
function menuOffers(offers: PublicOffer[], toAmount: (minor: number | null) => number): MenuOffer[] {
  const now = Date.now();

  return offers
    .filter((offer) => !offer.endsAt || new Date(offer.endsAt).getTime() > now)
    .map((offer) => ({
      key: offer.key,
      placement: offer.placement,
      endsAt: offer.endsAt ? new Date(offer.endsAt).toISOString() : undefined,
      titleAr: offer.titleAr,
      titleEn: offer.titleEn ?? offer.titleAr,
      descriptionAr: offer.descriptionAr ?? '',
      descriptionEn: offer.descriptionEn ?? offer.descriptionAr ?? '',
      image: offer.image?.url,
      imageSrcSet: offer.image?.srcSet ?? undefined,
      price: offer.offerPriceMinor === null ? undefined : toAmount(offer.offerPriceMinor),
      originalPrice: offer.originalPriceMinor === null ? undefined : toAmount(offer.originalPriceMinor),
      discountPercent: offer.discountPercent ?? undefined,
      ctaUrl: offer.ctaUrl ?? undefined,
      ctaLabelAr: offer.ctaLabelAr ?? undefined,
      ctaLabelEn: offer.ctaLabelEn ?? undefined,
    }));
}
