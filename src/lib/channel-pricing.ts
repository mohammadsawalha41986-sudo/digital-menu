export const SALES_CHANNELS = [
  'HungerStation',
  'Jahez',
  'Keeta',
  'Ninja',
  'The Chefz',
  'Noon Food',
  'ToYou',
  'Careem',
  'Mrsool',
  'Deliverect',
  'Website',
  'WhatsApp',
  'Direct Delivery',
  'Pickup',
] as const;

export type SalesChannelName = (typeof SALES_CHANNELS)[number];

export type ChannelCategory = 'aggregator' | 'middleware' | 'direct';
export type ChannelApiSupportLevel = 'OFFICIAL_API_SUPPORTED' | 'PARTNER_API_RESTRICTED' | 'NATIVE_DIRECT';

export interface SalesChannelMetadata {
  name: SalesChannelName;
  slug: string;
  nameAr: string;
  nameEn: string;
  shortMark: string;
  brandBg: string;
  brandFg: string;
  category: ChannelCategory;
  apiSupport: ChannelApiSupportLevel;
  supportsMenuSync: boolean;
  supportsOrderSync: boolean;
  supportsSettlementReconciliation: boolean;
  requiredEnvVars: string[];
  apiNoteAr: string;
  apiNoteEn: string;
  defaultCommissionBps: number;
  defaultPaymentBps: number;
  defaultFeeTaxBps: number;
  defaultDeliveryMinor: number;
  defaultPromoContributionBps: number;
  defaultTargetMarginBps: number;
  defaultLowMarginAlertBps: number;
}

export const CHANNEL_METADATA: Record<SalesChannelName, SalesChannelMetadata> = {
  HungerStation: {
    name: 'HungerStation',
    slug: 'hungerstation',
    nameAr: 'هنقرستيشن',
    nameEn: 'HungerStation',
    shortMark: 'HS',
    brandBg: '#FFCC00',
    brandFg: '#1A1600',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['HUNGERSTATION_API_BASE_URL', 'HUNGERSTATION_CLIENT_ID', 'HUNGERSTATION_CLIENT_SECRET'],
    apiNoteAr: 'يتطلب اعتماد شريك Delivery Hero / HungerStation POS أو الربط عبر Deliverect؛ متاح تصدير الكتالوج الرسمي CSV/Excel فوراً.',
    apiNoteEn: 'Requires authorized Delivery Hero / HungerStation partner POS credentials or Deliverect middleware; CSV/Excel catalogue export is ready.',
    defaultCommissionBps: 2000,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  Jahez: {
    name: 'Jahez',
    slug: 'jahez',
    nameAr: 'جاهز',
    nameEn: 'Jahez',
    shortMark: 'JH',
    brandBg: '#D81E27',
    brandFg: '#FFFFFF',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['JAHEZ_API_BASE_URL', 'JAHEZ_API_KEY', 'JAHEZ_MERCHANT_SECRET'],
    apiNoteAr: 'يتطلب مفاتيح Partner API معتمدة من جاهز أو الربط عبر Deliverect؛ متاح قالب تصدير جاهز CSV/Excel.',
    apiNoteEn: 'Requires authorized Jahez Partner API credentials or Deliverect middleware; Jahez CSV/Excel template export is ready.',
    defaultCommissionBps: 2000,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  Keeta: {
    name: 'Keeta',
    slug: 'keeta',
    nameAr: 'كيتا',
    nameEn: 'Keeta',
    shortMark: 'KT',
    brandBg: '#FFD100',
    brandFg: '#141414',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['KEETA_API_BASE_URL', 'KEETA_APP_ID', 'KEETA_APP_SECRET'],
    apiNoteAr: 'يتطلب اعتماد Meituan / Keeta Open Platform أو وسيط Deliverect؛ متاح تصدير الكتالوج CSV/Excel.',
    apiNoteEn: 'Requires authorized Keeta Open Platform credentials or Deliverect middleware; CSV/Excel export is ready.',
    defaultCommissionBps: 1800,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  Ninja: {
    name: 'Ninja',
    slug: 'ninja',
    nameAr: 'نينجا',
    nameEn: 'Ninja',
    shortMark: 'NJ',
    brandBg: '#121826',
    brandFg: '#4ADE80',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['NINJA_API_BASE_URL', 'NINJA_API_TOKEN'],
    apiNoteAr: 'يتطلب رمز API رسمي من شريك Ninja؛ متاح تصدير الكتالوج وتتبع النقرات وUTM.',
    apiNoteEn: 'Requires official Ninja partner API token; catalogue export and click/UTM tracking are ready.',
    defaultCommissionBps: 1900,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  'The Chefz': {
    name: 'The Chefz',
    slug: 'the-chefz',
    nameAr: 'ذا شيفز',
    nameEn: 'The Chefz',
    shortMark: 'TC',
    brandBg: '#2B1B4D',
    brandFg: '#FDE68A',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['THECHEFZ_API_BASE_URL', 'THECHEFZ_API_KEY'],
    apiNoteAr: 'يتطلب مفاتيح Partner API معتمدة من The Chefz؛ متاح تصدير الكتالوج وتتبع الروابط.',
    apiNoteEn: 'Requires authorized The Chefz partner credentials; catalogue export and tracked ordering links are ready.',
    defaultCommissionBps: 2200,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  'Noon Food': {
    name: 'Noon Food',
    slug: 'noon-food',
    nameAr: 'نون فود',
    nameEn: 'Noon Food',
    shortMark: 'NF',
    brandBg: '#FEEE00',
    brandFg: '#1E1E1E',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['NOON_FOOD_API_BASE_URL', 'NOON_FOOD_API_KEY', 'NOON_FOOD_MERCHANT_ID'],
    apiNoteAr: 'يتطلب اعتماد Noon Food Partner API أو Deliverect؛ متاح تصدير الكتالوج CSV/Excel وتتبع الروابط وQR.',
    apiNoteEn: 'Requires Noon Food Partner API credentials or Deliverect middleware; CSV/Excel export & tracked QR links are ready.',
    defaultCommissionBps: 2000,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  ToYou: {
    name: 'ToYou',
    slug: 'toyou',
    nameAr: 'تويو',
    nameEn: 'ToYou',
    shortMark: 'TY',
    brandBg: '#E11D48',
    brandFg: '#FFFFFF',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['TOYOU_API_BASE_URL', 'TOYOU_API_KEY'],
    apiNoteAr: 'يتطلب اعتماد ToYou Merchant API؛ متاح التصدير وتتبع النقرات وUTM.',
    apiNoteEn: 'Requires authorized ToYou Merchant API credentials; catalogue export and click/UTM attribution are ready.',
    defaultCommissionBps: 1800,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  Careem: {
    name: 'Careem',
    slug: 'careem',
    nameAr: 'كريم فود',
    nameEn: 'Careem Food',
    shortMark: 'CR',
    brandBg: '#00AA4F',
    brandFg: '#FFFFFF',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['CAREEM_API_BASE_URL', 'CAREEM_CLIENT_ID', 'CAREEM_CLIENT_SECRET'],
    apiNoteAr: 'يتطلب اعتماد Careem Food Partner API أو Deliverect؛ متاح تصدير الكتالوج CSV/Excel.',
    apiNoteEn: 'Requires authorized Careem Food Partner API or Deliverect middleware; CSV/Excel export is ready.',
    defaultCommissionBps: 2100,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  Mrsool: {
    name: 'Mrsool',
    slug: 'mrsool',
    nameAr: 'مرسول',
    nameEn: 'Mrsool',
    shortMark: 'MR',
    brandBg: '#16A34A',
    brandFg: '#FFFFFF',
    category: 'aggregator',
    apiSupport: 'PARTNER_API_RESTRICTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: ['MRSOOL_API_BASE_URL', 'MRSOOL_API_KEY'],
    apiNoteAr: 'يتطلب اعتماد Mrsool Partner API؛ متاح تصدير الكتالوج وروابط التتبع ورموز QR.',
    apiNoteEn: 'Requires authorized Mrsool Partner API credentials; catalogue export and tracked QR links are ready.',
    defaultCommissionBps: 1800,
    defaultPaymentBps: 250,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  Deliverect: {
    name: 'Deliverect',
    slug: 'deliverect',
    nameAr: 'ديليفريكت (وسيط POS)',
    nameEn: 'Deliverect (POS Middleware)',
    shortMark: 'DL',
    brandBg: '#0EA5E9',
    brandFg: '#082F49',
    category: 'middleware',
    apiSupport: 'OFFICIAL_API_SUPPORTED',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: true,
    requiredEnvVars: ['DELIVERECT_API_BASE_URL', 'DELIVERECT_CLIENT_ID', 'DELIVERECT_CLIENT_SECRET', 'DELIVERECT_ACCOUNT_ID'],
    apiNoteAr: 'يدعم واجهة API رسمية لمزامنة المنيو والطلبات ومطابقة التسويات فور توفير مفاتيح Deliverect OAuth في الخادم.',
    apiNoteEn: 'Official REST/OAuth API supported for menu sync, order webhooks, and settlement reconciliation once Deliverect server credentials are configured.',
    defaultCommissionBps: 0,
    defaultPaymentBps: 0,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  Website: {
    name: 'Website',
    slug: 'website',
    nameAr: 'الموقع والمنيو الإلكتروني',
    nameEn: 'Website / Digital Menu',
    shortMark: 'WB',
    brandBg: '#174575',
    brandFg: '#FFFFFF',
    category: 'direct',
    apiSupport: 'NATIVE_DIRECT',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: true,
    requiredEnvVars: [],
    apiNoteAr: 'قناة مباشرة مدمجة بالكامل داخل النظام — تُسجَّل الطلبات المؤكدة والإيرادات الفعلية مباشرة.',
    apiNoteEn: 'Native direct channel built into the platform — confirmed orders and real revenue are recorded directly.',
    defaultCommissionBps: 0,
    defaultPaymentBps: 0,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 3000,
    defaultLowMarginAlertBps: 1200,
  },
  WhatsApp: {
    name: 'WhatsApp',
    slug: 'whatsapp',
    nameAr: 'الطلب عبر واتساب',
    nameEn: 'WhatsApp Ordering',
    shortMark: 'WA',
    brandBg: '#25D366',
    brandFg: '#052E16',
    category: 'direct',
    apiSupport: 'NATIVE_DIRECT',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: false,
    requiredEnvVars: [],
    apiNoteAr: 'قناة مباشرة مدمجة مع السلة وتتبع النقرات والطلبات المرسلة عبر واتساب.',
    apiNoteEn: 'Native direct channel integrated with the cart, outbound click tracking, and WhatsApp order logging.',
    defaultCommissionBps: 0,
    defaultPaymentBps: 0,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 3000,
    defaultLowMarginAlertBps: 1200,
  },
  'Direct Delivery': {
    name: 'Direct Delivery',
    slug: 'direct-delivery',
    nameAr: 'التوصيل المباشر',
    nameEn: 'Direct Delivery',
    shortMark: 'DD',
    brandBg: '#0B203D',
    brandFg: '#D5AA55',
    category: 'direct',
    apiSupport: 'NATIVE_DIRECT',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: true,
    requiredEnvVars: [],
    apiNoteAr: 'قناة توصيل مباشر مدمجة بالكامل مع مناطق التوصيل وحساب رسوم المسافة.',
    apiNoteEn: 'Native direct delivery channel integrated with named delivery zones and distance fee quotes.',
    defaultCommissionBps: 0,
    defaultPaymentBps: 0,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 500,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 2500,
    defaultLowMarginAlertBps: 1000,
  },
  Pickup: {
    name: 'Pickup',
    slug: 'pickup',
    nameAr: 'الاستلام من الفرع',
    nameEn: 'Branch Pickup',
    shortMark: 'PK',
    brandBg: '#0F766E',
    brandFg: '#FFFFFF',
    category: 'direct',
    apiSupport: 'NATIVE_DIRECT',
    supportsMenuSync: true,
    supportsOrderSync: true,
    supportsSettlementReconciliation: true,
    requiredEnvVars: [],
    apiNoteAr: 'قناة استلام مباشر من الفرع دون عمولات تطبيقات التوصيل.',
    apiNoteEn: 'Native branch pickup channel with zero aggregator commission.',
    defaultCommissionBps: 0,
    defaultPaymentBps: 0,
    defaultFeeTaxBps: 1500,
    defaultDeliveryMinor: 0,
    defaultPromoContributionBps: 0,
    defaultTargetMarginBps: 3200,
    defaultLowMarginAlertBps: 1200,
  },
};

export function resolveChannelBySlugOrName(value: string): SalesChannelName | null {
  const cleaned = value.trim().toLowerCase();
  for (const name of SALES_CHANNELS) {
    if (name.toLowerCase() === cleaned || CHANNEL_METADATA[name].slug === cleaned) {
      return name;
    }
  }
  return null;
}

/**
 * Safely appends UTM campaign attribution query parameters to an external or
 * internal ordering URL, rejecting non-HTTP(S) schemes (`javascript:`, `data:`).
 */
export function buildTrackedChannelUrl(
  rawUrl: string,
  utm?: {
    source?: string | null;
    medium?: string | null;
    campaign?: string | null;
    content?: string | null;
  },
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  if (utm?.source?.trim()) parsed.searchParams.set('utm_source', utm.source.trim().slice(0, 64));
  if (utm?.medium?.trim()) parsed.searchParams.set('utm_medium', utm.medium.trim().slice(0, 64));
  if (utm?.campaign?.trim()) parsed.searchParams.set('utm_campaign', utm.campaign.trim().slice(0, 96));
  if (utm?.content?.trim()) parsed.searchParams.set('utm_content', utm.content.trim().slice(0, 96));

  return parsed.toString();
}

export interface ChannelPricingInput {
  priceMinor: number;
  discountMinor: number;
  costMinor: number;
  deliveryMinor: number;
  fixedPaymentMinor: number;
  commissionRate: number;
  paymentRate: number;
  taxOnFeesRate: number;
  /** Optional extra restaurant-funded promotional contribution % on priceMinor (0..100). */
  promoContributionRate?: number;
}

export interface ChannelPricingEstimate {
  chargedMinor: number;
  promoContributionMinor?: number;
  commissionMinor: number;
  paymentMinor: number;
  feeTaxMinor: number;
  settlementMinor: number;
  contributionMinor: number;
}

/**
 * A settlement estimate using the entered agreement. Percentages apply to
 * the collected item price after the restaurant-funded discount & promotional
 * contribution. Delivery and the fixed payment charge are supplied as expenses
 * for this order.
 */
export function estimateChannelPricing(input: ChannelPricingInput): ChannelPricingEstimate | null {
  const {
    priceMinor,
    discountMinor,
    costMinor,
    deliveryMinor,
    fixedPaymentMinor,
    commissionRate,
    paymentRate,
    taxOnFeesRate,
    promoContributionRate = 0,
  } = input;
  const amounts = [priceMinor, discountMinor, costMinor, deliveryMinor, fixedPaymentMinor];
  const rates = [commissionRate, paymentRate, taxOnFeesRate, promoContributionRate];
  if (amounts.some((amount) => !Number.isSafeInteger(amount) || amount < 0 || amount > 100_000_000)) return null;
  if (rates.some((rate) => !Number.isFinite(rate) || rate < 0 || rate > 100)) return null;
  if (discountMinor > priceMinor) return null;

  const promoContributionMinor = Math.round((priceMinor * promoContributionRate) / 100);
  const totalPromoMinor = Math.min(priceMinor, discountMinor + promoContributionMinor);
  const chargedMinor = priceMinor - totalPromoMinor;
  const commissionMinor = Math.round((chargedMinor * commissionRate) / 100);
  const paymentMinor = Math.round((chargedMinor * paymentRate) / 100) + fixedPaymentMinor;
  const feeTaxMinor = Math.round(((commissionMinor + paymentMinor) * taxOnFeesRate) / 100);
  const settlementMinor = chargedMinor - commissionMinor - paymentMinor - feeTaxMinor - deliveryMinor;
  const contributionMinor = settlementMinor - costMinor;

  return {
    chargedMinor,
    ...(input.promoContributionRate !== undefined ? { promoContributionMinor } : {}),
    commissionMinor,
    paymentMinor,
    feeTaxMinor,
    settlementMinor,
    contributionMinor,
  };
}

/**
 * Computes the exact cost of a restaurant-funded discount on net settlement,
 * factoring in reduced variable commission/payment/fee-tax when the channel
 * computes fees on the post-discount price.
 */
export function estimateDiscountCost(input: ChannelPricingInput): number | null {
  const withDiscount = estimateChannelPricing(input);
  const withoutDiscount = estimateChannelPricing({ ...input, discountMinor: 0, promoContributionRate: 0 });
  if (!withDiscount || !withoutDiscount) return null;
  return Math.max(0, withoutDiscount.settlementMinor - withDiscount.settlementMinor);
}

/**
 * Computes the suggested channel price (in minor units) required either to:
 *  - achieve `targetMarginBps` contribution margin over `costMinor` (when `costMinor !== null`), or
 *  - preserve the restaurant's base menu price (`basePriceMinor`) as net settlement after channel fees.
 */
export function suggestChannelPrice(params: {
  basePriceMinor: number | null;
  costMinor: number | null;
  targetMarginBps: number;
  discountMinor: number;
  deliveryMinor: number;
  fixedPaymentMinor: number;
  commissionRate: number;
  paymentRate: number;
  taxOnFeesRate: number;
  promoContributionRate?: number;
}): number | null {
  const {
    basePriceMinor,
    costMinor,
    targetMarginBps,
    discountMinor,
    deliveryMinor,
    fixedPaymentMinor,
    commissionRate,
    paymentRate,
    taxOnFeesRate,
    promoContributionRate = 0,
  } = params;

  if (costMinor === null && (basePriceMinor === null || basePriceMinor <= 0)) return null;
  const targetMarginRate = Math.max(0, Math.min(90, targetMarginBps / 100)) / 100;
  const feeFactor = ((commissionRate + paymentRate) / 100) * (1 + taxOnFeesRate / 100);
  const keepRatio = 1 - feeFactor - (costMinor !== null ? targetMarginRate : 0);
  if (keepRatio <= 0.02) return null;

  const fixedTax = fixedPaymentMinor * (taxOnFeesRate / 100);
  const requiredNet = costMinor !== null ? costMinor : (basePriceMinor ?? 0);
  const rawCharged = Math.ceil((requiredNet + deliveryMinor + fixedPaymentMinor + fixedTax) / keepRatio);
  const promoScale = Math.max(0.1, 1 - promoContributionRate / 100);
  let candidate = Math.max(discountMinor + 1, Math.ceil((rawCharged + discountMinor) / promoScale) - 5);

  for (let step = 0; step < 600; step += 1) {
    const est = estimateChannelPricing({
      priceMinor: candidate,
      discountMinor,
      costMinor: costMinor ?? 0,
      deliveryMinor,
      fixedPaymentMinor,
      commissionRate,
      paymentRate,
      taxOnFeesRate,
      promoContributionRate,
    });
    if (est) {
      if (costMinor !== null) {
        const neededContribution = Math.round(est.chargedMinor * targetMarginRate);
        if (est.contributionMinor >= neededContribution) return candidate;
      } else if (basePriceMinor !== null && est.settlementMinor >= basePriceMinor) {
        return candidate;
      }
    }
    candidate += 1;
  }
  return candidate;
}

/**
 * Evaluates whether a listing triggers a low-profitability alert:
 * - Negative contribution margin (loss per order), OR
 * - Contribution margin ratio (in bps of charged price) is below `lowMarginAlertBps`.
 */
export function evaluateListingMarginHealth(params: {
  estimate: ChannelPricingEstimate | null;
  costMinor: number | null;
  lowMarginAlertBps?: number;
}): { marginBps: number; status: 'loss' | 'low' | 'healthy' } | null {
  const { estimate, costMinor, lowMarginAlertBps = 1000 } = params;
  if (!estimate || costMinor === null) return null;
  if (estimate.contributionMinor < 0) {
    const lossBps =
      estimate.chargedMinor > 0
        ? Math.round((estimate.contributionMinor * 10000) / estimate.chargedMinor)
        : -10000;
    return { marginBps: lossBps, status: 'loss' };
  }
  const marginBps =
    estimate.chargedMinor > 0
      ? Math.round((estimate.contributionMinor * 10000) / estimate.chargedMinor)
      : 0;
  return {
    marginBps,
    status: marginBps < lowMarginAlertBps ? 'low' : 'healthy',
  };
}

/**
 * Official-style partner catalogue export schemas per channel.
 *
 * SECURITY INVARIANT:
 * Partner exports MUST NEVER include internal food cost (`costMinor`),
 * channel commission (`commissionBps`), payment fee (`paymentBps`, `fixedPaymentMinor`),
 * tax on fees (`feeTaxBps`), restaurant delivery cost (`deliveryMinor`),
 * net settlement (`settlementMinor`), or contribution margin (`contributionMinor`).
 */
export interface PartnerExportRowInput {
  itemCode: string;
  nameAr: string;
  nameEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  categoryAr: string;
  categoryEn: string | null;
  currency: string;
  priceFormatted: string;
  discountFormatted: string;
  netCustomerPriceFormatted: string;
  available: boolean;
  calories: number | null;
  allergens: string[];
  imageUrl: string;
  offerLabelAr?: string | null;
}

export function buildPartnerCatalogueSheet(
  channel: SalesChannelName,
  rows: PartnerExportRowInput[],
  templateMode: 'standard' | 'partner' = 'standard',
): { headers: string[]; rows: (string | number | null)[][]; fileSlug: string } {
  if (templateMode === 'standard') {
    const headers = [
      'item_code',
      'name_ar',
      'name_en',
      'description_ar',
      'description_en',
      'category_ar',
      'category_en',
      'currency',
      'channel_price',
      'restaurant_discount',
      'available',
      'calories',
      'allergens',
      'image_url',
    ];
    return {
      headers,
      fileSlug: 'asad-channel-catalogue',
      rows: rows.map((r) => [
        r.itemCode,
        r.nameAr,
        r.nameEn,
        r.descriptionAr,
        r.descriptionEn,
        r.categoryAr,
        r.categoryEn,
        r.currency,
        r.priceFormatted,
        r.discountFormatted,
        r.available ? 'yes' : 'no',
        r.calories,
        r.allergens.join('; '),
        r.imageUrl,
      ]),
    };
  }

  switch (channel) {
    case 'HungerStation':
      return {
        fileSlug: 'hungerstation-menu-template',
        headers: [
          'SKU',
          'Category (AR)',
          'Category (EN)',
          'Item Name (AR)',
          'Item Name (EN)',
          'Description (AR)',
          'Description (EN)',
          'Price (SAR)',
          'Promotional Discount (SAR)',
          'Calories (kcal)',
          'Allergens',
          'Active',
          'Photo URL',
        ],
        rows: rows.map((r) => [
          r.itemCode,
          r.categoryAr,
          r.categoryEn ?? '',
          r.nameAr,
          r.nameEn ?? '',
          r.descriptionAr ?? '',
          r.descriptionEn ?? '',
          r.priceFormatted,
          r.discountFormatted,
          r.calories ?? '',
          r.allergens.join('; '),
          r.available ? 'ACTIVE' : 'INACTIVE',
          r.imageUrl,
        ]),
      };
    case 'Jahez':
      return {
        fileSlug: 'jahez-catalogue-template',
        headers: [
          'ItemCode',
          'SectionAr',
          'SectionEn',
          'TitleAr',
          'TitleEn',
          'DetailsAr',
          'DetailsEn',
          'SellPrice',
          'DiscountAmount',
          'FinalCustomerPrice',
          'Calories',
          'Allergens',
          'IsAvailable',
          'ImageLink',
        ],
        rows: rows.map((r) => [
          r.itemCode,
          r.categoryAr,
          r.categoryEn ?? '',
          r.nameAr,
          r.nameEn ?? '',
          r.descriptionAr ?? '',
          r.descriptionEn ?? '',
          r.priceFormatted,
          r.discountFormatted,
          r.netCustomerPriceFormatted,
          r.calories ?? '',
          r.allergens.join(', '),
          r.available ? '1' : '0',
          r.imageUrl,
        ]),
      };
    case 'Keeta':
      return {
        fileSlug: 'keeta-menu-import',
        headers: [
          'external_sku',
          'category_name_ar',
          'category_name_en',
          'dish_name_ar',
          'dish_name_en',
          'dish_desc_ar',
          'dish_desc_en',
          'list_price',
          'merchant_promo_off',
          'energy_kcal',
          'allergen_tags',
          'stock_status',
          'media_url',
        ],
        rows: rows.map((r) => [
          r.itemCode,
          r.categoryAr,
          r.categoryEn ?? '',
          r.nameAr,
          r.nameEn ?? '',
          r.descriptionAr ?? '',
          r.descriptionEn ?? '',
          r.priceFormatted,
          r.discountFormatted,
          r.calories ?? '',
          r.allergens.join('|'),
          r.available ? 'in_stock' : 'out_of_stock',
          r.imageUrl,
        ]),
      };
    case 'Deliverect':
      return {
        fileSlug: 'deliverect-plu-catalogue',
        headers: [
          'plu',
          'category_ar',
          'category_en',
          'name_ar',
          'name_en',
          'description_ar',
          'description_en',
          'price_decimal',
          'promo_discount',
          'calories',
          'allergens',
          'snoozed',
          'image_url',
        ],
        rows: rows.map((r) => [
          r.itemCode,
          r.categoryAr,
          r.categoryEn ?? '',
          r.nameAr,
          r.nameEn ?? '',
          r.descriptionAr ?? '',
          r.descriptionEn ?? '',
          r.priceFormatted,
          r.discountFormatted,
          r.calories ?? '',
          r.allergens.join('; '),
          r.available ? 'false' : 'true',
          r.imageUrl,
        ]),
      };
    case 'Noon Food':
    case 'Careem':
    case 'Mrsool':
    case 'Ninja':
    case 'The Chefz':
    case 'ToYou':
      return {
        fileSlug: `${CHANNEL_METADATA[channel].slug}-catalogue`,
        headers: [
          'partner_item_id',
          'channel',
          'category_ar',
          'category_en',
          'item_ar',
          'item_en',
          'description_ar',
          'description_en',
          'currency',
          'price',
          'discount',
          'final_price',
          'calories',
          'allergens',
          'available',
          'offer_badge_ar',
          'image_url',
        ],
        rows: rows.map((r) => [
          r.itemCode,
          channel,
          r.categoryAr,
          r.categoryEn ?? '',
          r.nameAr,
          r.nameEn ?? '',
          r.descriptionAr ?? '',
          r.descriptionEn ?? '',
          r.currency,
          r.priceFormatted,
          r.discountFormatted,
          r.netCustomerPriceFormatted,
          r.calories ?? '',
          r.allergens.join('; '),
          r.available ? 'TRUE' : 'FALSE',
          r.offerLabelAr ?? '',
          r.imageUrl,
        ]),
      };
    default:
      return {
        fileSlug: `${CHANNEL_METADATA[channel].slug}-direct-catalogue`,
        headers: [
          'item_code',
          'channel',
          'category_ar',
          'category_en',
          'name_ar',
          'name_en',
          'description_ar',
          'description_en',
          'currency',
          'price',
          'discount',
          'net_price',
          'calories',
          'allergens',
          'available',
          'offer_label',
          'image_url',
        ],
        rows: rows.map((r) => [
          r.itemCode,
          channel,
          r.categoryAr,
          r.categoryEn ?? '',
          r.nameAr,
          r.nameEn ?? '',
          r.descriptionAr ?? '',
          r.descriptionEn ?? '',
          r.currency,
          r.priceFormatted,
          r.discountFormatted,
          r.netCustomerPriceFormatted,
          r.calories ?? '',
          r.allergens.join('; '),
          r.available ? 'yes' : 'no',
          r.offerLabelAr ?? '',
          r.imageUrl,
        ]),
      };
  }
}
