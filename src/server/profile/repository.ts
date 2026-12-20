import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';
import { categoryKey } from '@/templates/street-food/sabah/section-plan';
import { readDirectOrderPolicy } from '@/lib/direct-order';
import { readBranchDiscount } from './branch-discount';
import { readDeliveryOverride } from '@/server/delivery/branch-config';
import { discountedOptionPrice, isDiscountMode, isOfferSort, liveDiscount } from '@/lib/discount';
import { cache } from 'react';
import { parsePublicId } from '@/lib/public-id';
import { DEFAULT_LOCALE, isLocale } from '@/i18n/config';
import { deliveryZoneName } from '@/lib/delivery';
import { prisma } from '@/server/db/client';
import { getStorage } from '@/server/storage';
import { discountPercent, liveOfferWhere } from '@/server/offers/scheduling';
import { resolveDesign, UNSTYLED, type DesignRowLike } from '@/menu-studio/resolve';
import { parseWorkingHours } from '@/server/business/hours';
import { isMenuLive } from '@/server/menus/scheduling';
import { buildSrcSet, objectPosition } from '@/server/media/derivatives';
import { resolveMediaUrl } from '@/server/media/url';
import {
  isMarketingProvider,
  ACTIVE_MARKETING_PROVIDERS,
  type PublicMarketingTracker,
} from '@/lib/marketing-integrations';
import { CHANNEL_METADATA, SALES_CHANNELS } from '@/lib/channel-pricing';
type KnownSalesChannel = (typeof SALES_CHANNELS)[number];
import type {
  PublicCategory,
  PublicDeliveryChannel,
  PublicDownload,
  PublicImage,
  PublicItem,
  PublicModifierGroup,
  PublicMenu,
  PublicProfile,
} from './types';

/**
 * Public profile resolution — the read side of the permanent-QR architecture
 * (master spec §10, §48, §166; GOALS I1, I2).
 *
 *   QR → /m/{publicId}[/b/{branchKey}] → Business → published menus
 *      → template + brand → rendered experience
 *
 * Nothing in that chain is encoded in the QR beyond `publicId` (and, for a
 * branch code, the branch key). Changing a price, a template, a brand colour
 * or a PDF changes what the later steps return; the first steps are untouched,
 * which is why a printed QR never needs regenerating.
 *
 * This is also where an unauthenticated visitor meets the database, so it
 * validates the identifier before querying, selects only publishable columns,
 * and filters out everything not meant to be public.
 */

export interface GetPublicProfileOptions {
  /** Branch key from `/m/{publicId}/b/{branchKey}`, when present. */
  branchKey?: string | null;
  /**
   * Menu key from `/m/{publicId}/menu/{menuKey}`, when present.
   *
   * Narrows the profile to one menu rather than loading a different shape:
   * the single-menu page is the same profile with a smaller `menus` array, so
   * every template renders it without knowing the route exists.
   */
  menuKey?: string | null;
}

/**
 * One profile load per request, however many callers ask for it.
 *
 * Every public page reads the profile twice — once in `generateMetadata` for
 * the title, description and share image, once in the component that renders
 * it — and both went to the database. A single menu view was around forty
 * queries where twenty would do, on the route that has to be fast on a phone.
 *
 * `cache` is request-scoped, so this is deduplication and not caching: nothing
 * outlives the response, and a price saved a moment ago is still read fresh by
 * the next visitor. That matters here, because it is the property the
 * cross-request profile cache could not offer without a way to express an
 * offer that expires at 22:00.
 *
 * The key is the three primitives rather than the options object, whose
 * identity differs between two callers that mean the same thing — the
 * single-menu page passes a fresh `{ menuKey }` in each of its two calls.
 */
const loadPublicProfile = cache(
  (
    publicId: string,
    branchKey: string | null,
    menuKey: string | null,
  ): Promise<PublicProfile | null> =>
    loadProfile({ publicId, status: 'ACTIVE' }, { branchKey, menuKey }),
);

export async function getPublicProfile(
  rawPublicId: string,
  options: GetPublicProfileOptions = {},
): Promise<PublicProfile | null> {
  const publicId = parsePublicId(rawPublicId);

  // Reject malformed identifiers in the application layer rather than handing
  // arbitrary strings to the data layer (master spec §127).
  if (!publicId) return null;

  return loadPublicProfile(publicId, options.branchKey ?? null, options.menuKey ?? null);
}

/**
 * The same profile, for a business that is not public yet.
 *
 * The builder has to show a draft while it is being built, and the only
 * honest preview is the real one — so this reuses the identical query, the
 * identical mapping and (through renderProfile) the identical components. The
 * *only* difference is that it matches on the internal id and does not require
 * ACTIVE status.
 *
 * It performs no authorisation of its own: every caller resolves the business
 * through the tenant context first, and the route that uses it requires staff
 * with a grant. Nothing here is reachable from a public URL.
 */
export async function getProfileForPreview(
  businessId: string,
  options: GetPublicProfileOptions & { campaignKey?: string; studioLayers?: boolean } = {},
): Promise<PublicProfile | null> {
  // Unpublished menus are included here and nowhere else: a builder that shows
  // nothing until the first publish is a builder nobody can use. The public
  // path cannot reach this argument.
  return loadProfile({ id: businessId }, options, { includeUnpublished: true, campaignKey: options.campaignKey, studioLayers:options.studioLayers });
}

async function loadProfile(
  where: { publicId: string; status: 'ACTIVE' } | { id: string },
  options: GetPublicProfileOptions = {},
  internal: { includeUnpublished?: boolean; campaignKey?: string; studioLayers?: boolean } = {},
): Promise<PublicProfile | null> {
  const business = await prisma.business.findFirst({
    where,
    select: {
      id: true,
      publicId: true,
      type: true,
      defaultLocale: true,
      currency: true,
      nameAr: true,
      nameEn: true,
      descriptionAr: true,
      descriptionEn: true,
      templateKey: true,
      variantKey: true,
      heroIntervalSec: true,
      deliveryLat: true,
      deliveryLng: true,
      deliveryZones: { orderBy: { maxMeters: 'asc' }, select: { maxMeters: true, feeMinor: true, nameAr: true, nameEn: true } },
      offersSignupEnabled: true,
      loyaltyProgram: { select: { enabled: true, spendStepMinor: true, pointsPerStep: true, rewardCost: true, rewardName: true, currency: true, rewards: { where: { enabled: true }, orderBy: { points: "asc" }, select: { id: true, nameAr: true, nameEn: true, points: true, minLifetimePoints: true } }, tiers: { orderBy: { threshold: "asc" }, select: { nameAr: true, nameEn: true, threshold: true } } } },
      offersSort: true,
      autoUpsell: true,
      discountIncludesOptions: true,
      heroBanners: {
        where: { isVisible: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          headingAr: true,
          headingEn: true,
          subheadingAr: true,
          subheadingEn: true,
          ctaLabelAr: true,
          ctaLabelEn: true,
          ctaUrl: true,
          startsAt: true,
          endsAt: true,
          overlay: true,
          focalX: true,
          focalY: true,
          mobileFocalX: true,
          mobileFocalY: true,
          media: { select: MEDIA_SELECT },
        },
      },
      showPlatformFooter: true,
      phone: true,
      whatsapp: true,
      email: true,
      website: true,
      instagram: true,
      tiktok: true,
      facebook: true,
      linkedin: true,
      youtube: true,
      googleMapsUrl: true,
      addressAr: true,
      addressEn: true,
      workingHours: true,
      indexProfile: true,
      metaTitleAr: true,
      metaTitleEn: true,
      metaDescriptionAr: true,
      metaDescriptionEn: true,
      logo: { select: MEDIA_SELECT },
      welcome: { select: MEDIA_SELECT },
      ogImage: { select: MEDIA_SELECT },
      brandTheme: { select: BRAND_SELECT },
      branches: {
        where: internal.includeUnpublished && options.branchKey
          ? { key: options.branchKey }
          : { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
        select: {
          id: true,
          independentMenuId: true,
          workspaceBusinessId: true,
          legacyMenuFallback: true,
          workspaceBusiness: { select: { status: true } },
          deliveryOverride: true,
          directOrderPolicy: true,
          deliveryHours: true,
          key: true,
          nameAr: true,
          nameEn: true,
          addressAr: true,
          addressEn: true,
          phone: true,
          whatsapp: true,
          googleMapsUrl: true,
          workingHours: true,
        },
      },
      marketingIntegrations: {
        where: { provider: { in: [...ACTIVE_MARKETING_PROVIDERS] } },
        select: {
          isEnabled: true,
          scopeKey: true,
          provider: true,
          brandId: true,
          trackingId: true,
          secondaryId: true,
          scriptUrl: true,
          consentRequired: true,
          respectDnt: true,
        },
      },
      branchChannelConfigs: {
        where: { isEnabled: true, showOnStorefront: true },
        select: {
          scopeKey: true,
          channel: true,
          orderingUrl: true,
          storeUrl: true,
          logoUrl: true,
          displayNameAr: true,
          displayNameEn: true,
        },
      },
      offers: {
        // Expired and scheduled offers are excluded by the query itself, so a
        // failed job can never leave one on a customer's menu (§42).
        where: internal.includeUnpublished && internal.campaignKey ? { OR: [liveOfferWhere(), { key: internal.campaignKey }] } : liveOfferWhere(),
        orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
        select: {
          key: true,
          titleAr: true,
          titleEn: true,
          descriptionAr: true,
          descriptionEn: true,
          originalPriceMinor: true,
          offerPriceMinor: true,
          discountPercent: true,
          ctaLabelAr: true,
          ctaLabelEn: true,
          ctaUrl: true,
          placement: true,
          isFeatured: true,
          endsAt: true,
          image: { select: MEDIA_SELECT },
        },
      },
      publicFiles: {
        // Only rows staff explicitly published reach a visitor (§108).
        where: { isPublic: true },
        orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
        select: {
          key: true,
          kind: true,
          titleAr: true,
          titleEn: true,
          descriptionAr: true,
          descriptionEn: true,
          externalUrl: true,
          allowDownload: true,
          currentVersion: { select: { sizeBytes: true, contentType: true } },
        },
      },
      menus: {
        // Only menus that are active *and* carry a published version reach a
        // visitor. A draft menu is invisible even though its rows exist —
        // except in the staff preview, which exists to show work in progress.
        where: internal.includeUnpublished
          ? {}
          : { status: 'ACTIVE', currentVersion: { isNot: null } },
        orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
        select: {
          id: true,
          independentBranch: { select: { id: true } },
          status: true,
          key: true,
          titleAr: true,
          titleEn: true,
          descriptionAr: true,
          descriptionEn: true,
          currency: true,
          cover: { select: MEDIA_SELECT },
          startsAt: true,
          endsAt: true,
          dailyFrom: true,
          dailyTo: true,
          timezone: true,
          currentVersion: { select: { version: true, publishedAt: true } },
          design: {
            select: {
              themeKey: true,
              layoutKey: true,
              fontHeading: true,
              fontBody: true,
              fontPrice: true,
              fontAccent: true,
              imageStyle: true,
              density: true,
              showPrices: true,
              showImages: true,
              showCalories: true,
            },
          },
          categories: {
            where: { isActive: true, archivedAt: null, OR: [{ parentId: null }, { parent: { isActive: true, archivedAt: null } }] },
            orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
            select: {
              key: true,
              nameAr: true,
              nameEn: true,
              descriptionAr: true,
              descriptionEn: true,
              isFeatured: true,
              displayStyle: true,
              deviceStyles: true,
              sectionBannerPosition: true,
              sectionBanner: { select: MEDIA_SELECT },
              role: true,
              image: { select: MEDIA_SELECT },
              items: {
                // HIDDEN items never reach the public profile (§83).
                where: { availability: { not: 'HIDDEN' } },
                orderBy: [{ sortOrder: 'asc' }, { itemCode: 'asc' }],
                select: {
                  itemCode: true,
                  nameAr: true,
                  nameEn: true,
                  descriptionAr: true,
                  descriptionEn: true,
                  priceMinor: true,
                  currency: true,
                  calories: true,
                  servingSizeAr: true,
                  servingSizeEn: true,
                  ingredientsAr: true,
                  ingredientsEn: true,
                  allergens: true,
                  tags: true,
                  isFeatured: true,
                  availability: true,
                  pairsWith: true,
                  discountEnabled: true,
                  discountMode: true,
                  discountValue: true,
                  discountStartsAt: true,
                  discountEndsAt: true,
                  discountBranchKeys: true,
                  discountSortOrder: true,
                  discountUpdatedAt: true,
                  modifiers: {
                    where: { group: { isActive: true } },
                    orderBy: { sortOrder: 'asc' },
                    select: {
                      group: {
                        select: {
                          key: true,
                          nameAr: true,
                          nameEn: true,
                          descriptionAr: true,
                          descriptionEn: true,
                          minSelect: true,
                          maxSelect: true,
                          options: {
                            where: { isActive: true },
                            orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
                            select: {
                              key: true,
                              nameAr: true,
                              nameEn: true,
                              priceDeltaMinor: true,
                              caloriesDelta: true,
                              maxQty: true,
                              isDefault: true,
                            },
                          },
                        },
                      },
                    },
                  },
                  image: { select: MEDIA_SELECT },
                  gallery: {
                    orderBy: { sortOrder: 'asc' },
                    select: { media: { select: MEDIA_SELECT } },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!business) return null;

  // A branch key that does not resolve is treated as "no branch" rather than a
  // 404: a visitor scanning a branch QR after that branch was renamed should
  // still see the business.
  const activeBranch = options.branchKey
    ? (business.branches.find((branch) => branch.key === options.branchKey && (!branch.workspaceBusinessId || (branch.legacyMenuFallback && branch.workspaceBusiness?.status === 'DRAFT'))) ?? null)
    : null;

  const overrides = activeBranch ? await loadBranchOverrides(business.id, activeBranch.key) : null;
  // One instant for the whole page, so every dish agrees on which discounts are live.
  const sale: SaleContext = {
    now: new Date(),
    branchKey: activeBranch?.key ?? null,
    includesOptions: business.discountIncludesOptions,
  };

  /*
   * A named menu that does not resolve is *not* treated as "no menu": unlike a
   * renamed branch, a menu URL is a QR code's whole destination, and silently
   * showing every menu instead would be a different page than the one printed
   * on the table. The caller turns an unresolved key into a 404 by checking
   * `activeMenuKey` against an empty `menus`.
   */
  const activeMenuKey = options.menuKey ?? null;
  const plan = readStorefrontConfig(business.brandTheme?.storefrontConfig).sectionPlan;
  const planned = internal.includeUnpublished ? true : new Map(plan?.map(r=>[r.id,r.dishes]));

  // A menu without its own timezone is scheduled in the business's, which is
  // the one its opening hours already use.
  const businessTimezone =
    parseWorkingHours(activeBranch?.workingHours ?? business.workingHours)?.timezone ??
    'Asia/Riyadh';

  const branchBoundaries = [...(overrides?.values() ?? [])].flatMap(({ discount }) => [discount?.startsAt, discount?.endsAt]);
  const masterBoundary = await nextDiscountChange(business.id, sale.now);
  const refreshAt = [...branchBoundaries, masterBoundary ? new Date(masterBoundary) : null]
    .filter((boundary): boundary is Date => !!boundary && boundary > sale.now)
    .sort((a, b) => a.getTime() - b.getTime())[0]?.toISOString() ?? null;

  return {
    publicId: business.publicId,
    businessType: business.type,
    defaultLocale: isLocale(business.defaultLocale) ? business.defaultLocale : DEFAULT_LOCALE,
    currency: business.currency,
    nameAr: business.nameAr,
    nameEn: business.nameEn,
    descriptionAr: business.descriptionAr,
    descriptionEn: business.descriptionEn,
    logo: toImage(business.logo),
    welcome: toImage(business.welcome),
    templateKey: business.templateKey,
    variantKey: business.variantKey,
    brand: business.brandTheme ?? DEFAULT_BRAND,
    ...(business.loyaltyProgram?.enabled ? { loyalty: {
      spendStepMinor: business.loyaltyProgram.spendStepMinor, pointsPerStep: business.loyaltyProgram.pointsPerStep,
      rewardCost: business.loyaltyProgram.rewardCost, rewardName: business.loyaltyProgram.rewardName, currency: business.loyaltyProgram.currency, rewards: business.loyaltyProgram.rewards, tiers: business.loyaltyProgram.tiers,
    } } : {}),
    showPlatformFooter: business.showPlatformFooter,
    contact: {
      // A branch view prefers the branch's own contact details.
      phone: activeBranch?.phone ?? business.phone,
      whatsapp: activeBranch?.whatsapp ?? business.whatsapp,
      email: business.email,
      website: business.website,
      instagram: business.instagram,
      tiktok: business.tiktok,
      facebook: business.facebook,
      linkedin: business.linkedin,
      youtube: business.youtube,
      googleMapsUrl: activeBranch?.googleMapsUrl ?? business.googleMapsUrl,
      addressAr: activeBranch?.addressAr ?? business.addressAr,
      addressEn: activeBranch?.addressEn ?? business.addressEn,
      workingHours: parseWorkingHours(activeBranch?.workingHours ?? business.workingHours),
    },
    seo: {
      indexProfile: business.indexProfile,
      metaTitleAr: business.metaTitleAr,
      metaTitleEn: business.metaTitleEn,
      metaDescriptionAr: business.metaDescriptionAr,
      metaDescriptionEn: business.metaDescriptionEn,
      ogImage: toImage(business.ogImage),
    },
    branches: business.branches.map((branch) => ({
      directOrdering: readDirectOrderPolicy(branch.directOrderPolicy)?.enabled ?? false,
      key: branch.key,
      nameAr: branch.nameAr,
      nameEn: branch.nameEn,
      addressAr: branch.addressAr,
      addressEn: branch.addressEn,
      phone: branch.phone,
      whatsapp: branch.whatsapp,
      googleMapsUrl: branch.googleMapsUrl,
      workingHours: parseWorkingHours(branch.workingHours),
    })),
    activeBranchKey: activeBranch?.key ?? null,
    activeMenuKey,
    // Scheduling is applied here rather than in the query, because a daily
    // window depends on the business's timezone and on the clock — neither of
    // which is expressible in a Prisma `where`. Staff previewing their work
    // still see every menu, including ones outside their window (§57).
    menus: business.menus
      .filter((menu) => (internal.includeUnpublished && !options.branchKey) ||
        (activeBranch?.independentMenuId ? menu.id === activeBranch.independentMenuId : !menu.independentBranch))
      .filter(
        (menu) =>
          (internal.includeUnpublished && (!options.branchKey || activeBranch?.independentMenuId === menu.id)) ||
          (menu.status === 'ACTIVE' && menu.currentVersion !== null && isMenuLive(menu, { timezone: businessTimezone })),
      )
      // Narrowed *after* the scheduling filter, so a menu outside its window
      // is not reachable by naming it in the URL either.
      .filter((menu) => !activeMenuKey || menu.key === activeMenuKey)
      .map((menu): PublicMenu => toMenu(menu, overrides, business.currency, sale, internal.studioLayers, planned)),
    heroIntervalSec: business.heroIntervalSec,
    delivery: {
      ...(readDeliveryOverride(activeBranch?.deliveryOverride) ?? {
      origin:
        business.deliveryLat !== null && business.deliveryLng !== null
          ? { lat: Number(business.deliveryLat), lng: Number(business.deliveryLng) }
          : null,
      zones: business.deliveryZones.map((zone) => ({ maxKm: zone.maxMeters / 1000, feeMinor: zone.feeMinor, ...deliveryZoneName(zone) })),
      }),
      ...(activeBranch ? { directOrder: readDirectOrderPolicy(activeBranch.directOrderPolicy), deliveryHours: parseWorkingHours(activeBranch.deliveryHours) } : {}),
    },
    offersSort: isOfferSort(business.offersSort) ? business.offersSort : 'PERCENT',
    autoUpsell: business.autoUpsell,
    offersSignup: business.offersSignupEnabled,
    offersRefreshAt: refreshAt,
    heroRefreshAt: business.heroBanners
      .flatMap(({ startsAt, endsAt }) => [startsAt, endsAt])
      .filter((boundary): boundary is Date => boundary !== null && boundary > sale.now)
      .sort((a, b) => a.getTime() - b.getTime())[0]?.toISOString() ?? null,
    heroBanners: business.heroBanners.flatMap((banner) => {
      if (!internal.includeUnpublished &&
        ((banner.startsAt && banner.startsAt > sale.now) || (banner.endsAt && banner.endsAt <= sale.now))) return [];
      const image = toImage(banner.media);
      if (!image) return [];
      const at = (x: number | null, y: number | null) => (x !== null && y !== null ? objectPosition({ x, y }) : null);
      const desktop = at(banner.focalX, banner.focalY) ?? image.objectPosition;
      return [
        {
          id: banner.id,
          headingAr: banner.headingAr,
          headingEn: banner.headingEn,
          subheadingAr: banner.subheadingAr,
          subheadingEn: banner.subheadingEn,
          ctaLabelAr: banner.ctaLabelAr,
          ctaLabelEn: banner.ctaLabelEn,
          ctaUrl: banner.ctaUrl,
          overlay: banner.overlay,
          image: { ...image, objectPosition: desktop },
          mobilePosition: at(banner.mobileFocalX, banner.mobileFocalY) ?? desktop,
        },
      ];
    }),
    offers: business.offers.map((offer) => ({
      key: offer.key,
      titleAr: offer.titleAr,
      titleEn: offer.titleEn,
      descriptionAr: offer.descriptionAr,
      descriptionEn: offer.descriptionEn,
      image: toImage(offer.image),
      originalPriceMinor: offer.originalPriceMinor,
      offerPriceMinor: offer.offerPriceMinor,
      // Computed, never stored as marketing copy: a displayed discount is
      // arithmetic or it is absent (GOALS I9).
      discountPercent: discountPercent(
        offer.originalPriceMinor,
        offer.offerPriceMinor,
        offer.discountPercent,
      ),
      currency: business.currency,
      ctaLabelAr: offer.ctaLabelAr,
      ctaLabelEn: offer.ctaLabelEn,
      ctaUrl: offer.ctaUrl,
      placement: offer.placement,
      isFeatured: offer.isFeatured,
      endsAt: internal.includeUnpublished && internal.campaignKey === offer.key ? null : offer.endsAt,
    })),
    downloads: business.publicFiles.flatMap((file): PublicDownload[] => {
      if (file.kind === 'LINK') {
        return file.externalUrl
          ? [
              {
                key: file.key,
                titleAr: file.titleAr,
                titleEn: file.titleEn,
                descriptionAr: file.descriptionAr,
                descriptionEn: file.descriptionEn,
                kind: 'link' as const,
                url: file.externalUrl,
                fileSizeBytes: null,
                contentType: null,
                allowDownload: true,
              },
            ]
          : [];
      }

      // A published file with no current version would render as a broken
      // link; drop it instead (§120).
      if (!file.currentVersion) return [];

      return [
        {
          key: file.key,
          titleAr: file.titleAr,
          titleEn: file.titleEn,
          descriptionAr: file.descriptionAr,
          descriptionEn: file.descriptionEn,
          kind: 'file' as const,
          // The permanent per-file path — never a storage URL (§48).
          url: `/f/${business.publicId}/${file.key}`,
          fileSizeBytes: file.currentVersion.sizeBytes,
          contentType: file.currentVersion.contentType,
          allowDownload: file.allowDownload,
        },
      ];
    }),
    ...(() => {
      const resolvedTrackers: PublicMarketingTracker[] = [];
      let googleSiteVerification: string | null = null;
      for (const prov of ACTIVE_MARKETING_PROVIDERS) {
        const branchRow = activeBranch
          ? business.marketingIntegrations.find((m) => m.scopeKey === activeBranch.id && m.provider === prov)
          : undefined;
        const bizRow = business.marketingIntegrations.find((m) => m.scopeKey === '__business__' && m.provider === prov);
        const row = branchRow ?? bizRow;
        if (!row?.isEnabled || !row.trackingId || !isMarketingProvider(row.provider)) continue;
        if (row.provider === 'gsc') {
          googleSiteVerification = row.trackingId;
        }
        resolvedTrackers.push({
          provider: row.provider,
          brandId: row.brandId ?? null,
          trackingId: row.trackingId,
          secondaryId: row.secondaryId ?? null,
          scriptUrl: row.scriptUrl ?? null,
          consentRequired: row.consentRequired,
          respectDnt: row.respectDnt,
        });
      }
      return {
        ...(resolvedTrackers.length > 0 ? { marketingTrackers: resolvedTrackers } : {}),
        ...(googleSiteVerification ? { googleSiteVerification } : {}),
      };
    })(),
    ...(() => {
      const byChannel = new Map<string, (typeof business.branchChannelConfigs)[number]>();
      for (const cfg of business.branchChannelConfigs) {
        if (cfg.scopeKey === '__business__') byChannel.set(cfg.channel, cfg);
      }
      if (activeBranch) {
        for (const cfg of business.branchChannelConfigs) {
          if (cfg.scopeKey === activeBranch.id) byChannel.set(cfg.channel, cfg);
        }
      }
      const deliveryChannels: PublicDeliveryChannel[] = [];
      for (const cfg of byChannel.values()) {
        const target = (cfg.orderingUrl ?? cfg.storeUrl ?? '').trim();
        if (!target) continue;
        const meta = (SALES_CHANNELS as readonly string[]).includes(cfg.channel)
          ? CHANNEL_METADATA[cfg.channel as KnownSalesChannel]
          : null;
        const slug =
          meta?.slug ??
          cfg.channel
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
        if (!slug) continue;
        const branchParam = activeBranch ? `?branch=${encodeURIComponent(activeBranch.key)}` : '';
        deliveryChannels.push({
          channel: cfg.channel,
          slug,
          nameAr: cfg.displayNameAr?.trim() || meta?.nameAr || cfg.channel,
          nameEn: cfg.displayNameEn?.trim() || meta?.nameEn || cfg.channel,
          shortMark: meta?.shortMark ?? cfg.channel.slice(0, 2).toUpperCase(),
          brandBg: meta?.brandBg ?? '#1E293B',
          brandFg: meta?.brandFg ?? '#FFFFFF',
          logoUrl: cfg.logoUrl ?? null,
          trackedUrl: `/go/${encodeURIComponent(business.publicId)}/${encodeURIComponent(slug)}${branchParam}`,
        });
      }
      return deliveryChannels.length > 0 ? { deliveryChannels } : {};
    })(),
  };
}

const MEDIA_SELECT = {
  storageKey: true,
  sourceUrl: true,
  altAr: true,
  altEn: true,
  width: true,
  height: true,
  focalX: true,
  focalY: true,
  derivativeWidths: true,
} as const;

const BRAND_SELECT = {
  colorPrimary: true,
  colorSecondary: true,
  colorAccent: true,
  colorBackground: true,
  colorSurface: true,
  colorText: true,
  colorMuted: true,
  colorBorder: true,
  fontHeading: true,
  fontBody: true,
  radiusScale: true,
  menuPage: true,
  menuCard: true,
  menuPrice: true,
  menuSale: true,
  textScale: true,
  spacing: true,
  imageShape: true,
  sectionOrder: true,
  offersInsideMenu: true,
  storefrontConfig: true,
  heroEffect: true,
  dishEffect: true,
  backgroundStyle: true,
} as const;

interface MediaRow {
  storageKey: string;
  sourceUrl?: string | null;
  altAr: string | null;
  altEn: string | null;
  width: number | null;
  height: number | null;
  focalX?: number | null;
  focalY?: number | null;
  derivativeWidths?: number[];
}

function toImage(media: MediaRow | null | undefined): PublicImage | null {
  if (!media) return null;

  const url = resolveMediaUrl(media, (key) => getStorage().publicUrl(key));

  return {
    // The storage key never reaches the browser directly; the provider decides
    // what a public URL looks like (§56).
    url,
    altAr: media.altAr,
    altEn: media.altEn,
    width: media.width,
    height: media.height,
    srcSet: buildSrcSet(url, media.derivativeWidths ?? []),
    objectPosition: objectPosition(
      media.focalX !== null && media.focalX !== undefined && media.focalY !== null && media.focalY !== undefined
        ? { x: media.focalX, y: media.focalY }
        : null,
    ),
  };
}

type OverrideMap = Map<string, { priceMinor: number | null; availability: string | null; discount: ReturnType<typeof readBranchDiscount> }>;

/**
 * Loads branch deviations keyed by item code. Kept as a separate query rather
 * than a nested include so the shared-menu case — the common one — costs
 * nothing (§86).
 */
async function loadBranchOverrides(businessId: string, branchKey: string): Promise<OverrideMap> {
  const rows = await prisma.branchItemOverride.findMany({
    where: {
      branch: { businessId, key: branchKey },
      // Scope through the item's business too: an override must never be able
      // to reference another tenant's item.
      item: { businessId },
    },
    select: {
      priceMinor: true,
      availability: true,
      discountOverride: true,
      item: { select: { itemCode: true } },
    },
  });

  return new Map(
    rows.map((row) => [
      row.item.itemCode,
      { priceMinor: row.priceMinor, availability: row.availability, discount: readBranchDiscount(row.discountOverride) },
    ]),
  );
}

interface MenuRow {
  key: string;
  titleAr: string;
  titleEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  currency: string | null;
  cover: MediaRow | null;
  currentVersion: { version: number; publishedAt: Date | null } | null;
  design: DesignRowLike | null;
  categories: CategoryRow[];
}

interface CategoryRow {
  key: string;
  nameAr: string;
  nameEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  isFeatured: boolean;
  displayStyle: string;
  deviceStyles: unknown;
  sectionBannerPosition: string;
  sectionBanner: MediaRow | null;
  role: string | null;
  image: MediaRow | null;
  items: ItemRow[];
}

interface ItemRow {
  itemCode: string;
  nameAr: string;
  nameEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  priceMinor: number | null;
  currency: string;
  calories: number | null;
  servingSizeAr: string | null;
  servingSizeEn: string | null;
  ingredientsAr: string | null;
  ingredientsEn: string | null;
  allergens: string[];
  tags: string[];
  pairsWith: string[];
  discountEnabled: boolean;
  discountMode: string | null;
  discountValue: number | null;
  discountStartsAt: Date | null;
  discountEndsAt: Date | null;
  discountBranchKeys: string[];
  discountSortOrder: number;
  discountUpdatedAt: Date | null;
  modifiers: { group: PublicModifierGroup }[];
  isFeatured: boolean;
  availability: string;
  image: MediaRow | null;
  gallery: { media: MediaRow }[];
}

interface SaleContext {
  now: Date;
  branchKey: string | null;
  includesOptions: boolean;
}

/**
 * The next instant a discount starts or ends, so an open menu can refresh
 * itself then. Null when nothing is due to change.
 */
async function nextDiscountChange(businessId: string, now: Date): Promise<string | null> {
  const [starts, ends] = await Promise.all([
    prisma.menuItem.aggregate({
      where: { businessId, discountEnabled: true, discountStartsAt: { gt: now } },
      _min: { discountStartsAt: true },
    }),
    prisma.menuItem.aggregate({
      where: { businessId, discountEnabled: true, discountEndsAt: { gt: now } },
      _min: { discountEndsAt: true },
    }),
  ]);
  const times = [starts._min.discountStartsAt, ends._min.discountEndsAt].filter((value): value is Date => value !== null);
  return times.length ? new Date(Math.min(...times.map((time) => time.getTime()))).toISOString() : null;
}

function toMenu(
  menu: MenuRow,
  overrides: OverrideMap | null,
  businessCurrency: string,
  sale: SaleContext,
  studioLayers = false,
  planned?: Map<string,string[] | null> | true,
): PublicMenu {
  // A menu with no design row renders in the default theme rather than
  // unstyled — see src/menu-studio/resolve.ts.
  const design = resolveDesign(menu.design);

  const content = menu.categories.map((category): PublicCategory => {
    const row = toCategory(category, overrides, sale);
    return studioLayers ? row : withPresentation(row, design);
  });
  const visible = new Set(content.flatMap(category=>category.items.map(item=>item.code)));
  return {
    key: menu.key,
    titleAr: menu.titleAr,
    titleEn: menu.titleEn,
    descriptionAr: menu.descriptionAr,
    descriptionEn: menu.descriptionEn,
    // Null means "inherit", not "no currency": a menu without an override is
    // priced in the business's own.
    currency: menu.currency ?? businessCurrency,
    cover: toImage(menu.cover),
    publishedVersion: menu.currentVersion?.version ?? null,
    publishedAt: menu.currentVersion?.publishedAt ?? null,
    design,
    designOverrides: menu.design ?? UNSTYLED,
    // Staff can fill an empty section in preview. Public sections need at least one visible dish.
    categories: content.filter(category => category.items.length > 0 || planned === true ||
      planned?.get(categoryKey(menu.key,category.key))?.some(code=>visible.has(code))),
  };
}

/**
 * Applies the menu's display toggles to the read model.
 *
 * Hiding happens here rather than in CSS, so a hidden price is *absent* from
 * the page: not in the markup, not in view-source, not read out by a screen
 * reader. A price hidden only visually is still published.
 *
 * Nothing is deleted — the row keeps its price, and switching the toggle back
 * restores it.
 */
function withPresentation(category: PublicCategory, design: PublicMenu['design']): PublicCategory {
  if (design.showPrices && design.showCalories && design.showImages) return category;

  return {
    ...category,
    image: design.showImages ? category.image : null,
    sectionBanner: design.showImages ? category.sectionBanner : null,
    items: category.items.map((item) => ({
      ...item,
      priceMinor: design.showPrices ? item.priceMinor : null,
      // A hidden price hides its discount too: a "20% off" with no price is noise.
      discount: design.showPrices ? item.discount : null,
      calories: design.showCalories ? item.calories : null,
      image: design.showImages ? item.image : null,
      gallery: design.showImages ? item.gallery : [],
    })),
  };
}

function toCategory(category: CategoryRow, overrides: OverrideMap | null, sale: SaleContext): PublicCategory {
  return {
    key: category.key,
    nameAr: category.nameAr,
    nameEn: category.nameEn,
    descriptionAr: category.descriptionAr,
    descriptionEn: category.descriptionEn,
    image: toImage(category.image),
    isFeatured: category.isFeatured,
    displayStyle: category.displayStyle,
    deviceStyles: category.deviceStyles,
    sectionBannerPosition: category.sectionBannerPosition,
    sectionBanner: toImage(category.sectionBanner),
    role: category.role,
    items: category.items
      .map((item) => toItem(item, overrides, sale))
      .filter((item): item is PublicItem => item !== null),
  };
}

function toItem(item: ItemRow, overrides: OverrideMap | null, sale: SaleContext): PublicItem | null {
  const override = overrides?.get(item.itemCode);
  const availability = override?.availability ?? item.availability;

  // A branch may hide an item the business as a whole still serves.
  if (availability === 'HIDDEN') return null;

  // The price this view charges before any discount: the branch's own if it has one.
  const basePrice = override?.priceMinor ?? item.priceMinor;
  // A dish out of stock is not on offer: it stays listed, at its price, unmarked.
  const discount =
    availability === 'UNAVAILABLE'
      ? null
      : liveDiscount(
          override?.discount ?? {
            enabled: item.discountEnabled,
            mode: isDiscountMode(item.discountMode) ? item.discountMode : null,
            value: item.discountValue,
            startsAt: item.discountStartsAt,
            endsAt: item.discountEndsAt,
            branchKeys: item.discountBranchKeys,
          },
          basePrice,
          sale.now,
          sale.branchKey,
        );

  return {
    code: item.itemCode,
    nameAr: item.nameAr,
    nameEn: item.nameEn,
    descriptionAr: item.descriptionAr,
    descriptionEn: item.descriptionEn,
    // The price charged: the sale price while a discount is live.
    priceMinor: discount ? discount.saleMinor : basePrice,
    discount: discount
      ? {
          originalMinor: discount.originalMinor,
          percent: discount.percent,
          savingMinor: discount.savingMinor,
          startsAt: discount.startsAt?.toISOString() ?? null,
          endsAt: discount.endsAt?.toISOString() ?? null,
          sortOrder: item.discountSortOrder,
          updatedAt: item.discountUpdatedAt?.toISOString() ?? null,
        }
      : null,
    currency: item.currency,
    calories: item.calories,
    servingSizeAr: item.servingSizeAr,
    servingSizeEn: item.servingSizeEn,
    ingredientsAr: item.ingredientsAr,
    ingredientsEn: item.ingredientsEn,
    allergens: item.allergens,
    tags: item.tags,
    pairsWith: item.pairsWith,
    // A group with no active option offers nothing to choose.
    modifiers: item.modifiers
      .map((link) => link.group)
      .filter((group) => group.options.length > 0)
      .map((group) =>
        discount && sale.includesOptions
          ? {
              ...group,
              options: group.options.map((option) => ({
                ...option,
                originalPriceDeltaMinor: option.priceDeltaMinor,
                priceDeltaMinor: discountedOptionPrice(option.priceDeltaMinor, discount, true),
              })),
            }
          : group,
      ),
    isFeatured: item.isFeatured,
    isUnavailable: availability === 'UNAVAILABLE',
    image: toImage(item.image),
    gallery: item.gallery
      .map((entry) => toImage(entry.media))
      .filter((image): image is PublicImage => image !== null),
  };
}

/**
 * Used when a business has no brand theme yet. Mirrors the neutral defaults in
 * tokens.css so an un-branded profile is still legible rather than unstyled.
 */
const DEFAULT_BRAND: PublicProfile['brand'] = {
  colorPrimary: '#1f2421',
  colorSecondary: '#49a078',
  colorAccent: '#c9a227',
  colorBackground: '#fbf9f5',
  colorSurface: '#ffffff',
  colorText: '#16181a',
  colorMuted: '#6b7280',
  colorBorder: '#e5e1d8',
  fontHeading: 'system-serif',
  fontBody: 'system-sans',
  radiusScale: 'md',
  menuPage: null,
  menuCard: null,
  menuPrice: null,
  menuSale: null,
  textScale: 'md',
  spacing: 'regular',
  imageShape: 'landscape',
  sectionOrder: ['hero', 'menu', 'offers', 'reviews', 'location'],
  offersInsideMenu: true,
  heroEffect: 'slide',
  dishEffect: 'zoom',
  backgroundStyle: 'solid',
};
