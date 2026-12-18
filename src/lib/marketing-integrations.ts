/**
 * Marketing & Tracking Integrations definitions, strict allowlist validation
 * (XSS-safe), and official script endpoints for all 10 supported providers.
 */

export const MARKETING_PROVIDERS = [
  'metricool',
  'ga4',
  'gtm',
  'google_ads',
  'gsc',
  'meta_pixel',
  'tiktok_pixel',
  'snapchat_pixel',
  'clarity',
  'whatsapp_business',
] as const;

export type MarketingProvider = (typeof MARKETING_PROVIDERS)[number];

// Retain legacy provider types and stored identifiers for historical data,
// but never offer or execute retired integrations.
export const ACTIVE_MARKETING_PROVIDERS = MARKETING_PROVIDERS.filter((provider) => provider !== 'metricool');
export function isActiveMarketingProvider(value: string): boolean {
  return (ACTIVE_MARKETING_PROVIDERS as readonly string[]).includes(value);
}

export type VerificationStatus = 'UNCONFIGURED' | 'CONFIGURED' | 'VERIFIED' | 'FAILED';

export interface MarketingProviderMeta {
  id: MarketingProvider;
  nameAr: string;
  nameEn: string;
  category: 'analytics' | 'ads' | 'seo' | 'heatmaps' | 'messaging';
  shortMark: string;
  brandBg: string;
  brandFg: string;
  trackingIdLabelAr: string;
  trackingIdLabelEn: string;
  trackingIdPlaceholder: string;
  trackingIdPattern: RegExp;
  brandIdLabelAr?: string;
  brandIdLabelEn?: string;
  brandIdPlaceholder?: string;
  secondaryIdLabelAr?: string;
  secondaryIdLabelEn?: string;
  secondaryIdPlaceholder?: string;
  officialScriptUrl: string | null;
  requiresServerEnv?: string[];
  descriptionAr: string;
  descriptionEn: string;
}

export const ASAD_METRICOOL_DEFAULTS = {
  publicId: 'DG9PP1',
  brandId: '8966832',
  trackingHash: '6be60e01c37b4473e7937042a3031a2c',
  scriptUrl: 'https://tracker.metricool.com/resources/be.js',
  productionMenuUrl: 'https://menu.norivaglobal.com/m/DG9PP1',
} as const;

export const MARKETING_PROVIDER_META: Record<MarketingProvider, MarketingProviderMeta> = {
  metricool: {
    id: 'metricool',
    nameAr: 'Metricool (ميتريكول)',
    nameEn: 'Metricool',
    category: 'analytics',
    shortMark: 'MT',
    brandBg: '#FF3B7F',
    brandFg: '#FFFFFF',
    brandIdLabelAr: 'معرّف البراند (Brand ID)',
    brandIdLabelEn: 'Brand ID',
    brandIdPlaceholder: '1234567',
    trackingIdLabelAr: 'رمز التتبع (Tracking Hash)',
    trackingIdLabelEn: 'Tracking Hash',
    trackingIdPlaceholder: 'hash من سكربت Metricool الخاص بهذا المطعم',
    trackingIdPattern: /^[a-fA-F0-9]{16,64}$/,
    officialScriptUrl: 'https://tracker.metricool.com/resources/be.js',
    descriptionAr: 'تتبع زيارات المنيو والتحليلات الاجتماعية عبر السكربت الرسمي be.js.',
    descriptionEn: 'Official Metricool web tracker via tracker.metricool.com/resources/be.js.',
  },
  ga4: {
    id: 'ga4',
    nameAr: 'Google Analytics 4',
    nameEn: 'Google Analytics 4',
    category: 'analytics',
    shortMark: 'G4',
    brandBg: '#E37400',
    brandFg: '#FFFFFF',
    trackingIdLabelAr: 'معرّف القياس (Measurement ID)',
    trackingIdLabelEn: 'Measurement ID',
    trackingIdPlaceholder: 'G-XXXXXXXXXX',
    trackingIdPattern: /^G-[A-Z0-9]{6,16}$/i,
    officialScriptUrl: 'https://www.googletagmanager.com/gtag/js',
    descriptionAr: 'قياس الزيارات ومصادر الحركة والأحداث والتحويلات عبر GA4.',
    descriptionEn: 'Google Analytics 4 measurement and conversion tracking.',
  },
  gtm: {
    id: 'gtm',
    nameAr: 'Google Tag Manager',
    nameEn: 'Google Tag Manager',
    category: 'analytics',
    shortMark: 'TM',
    brandBg: '#246FDB',
    brandFg: '#FFFFFF',
    trackingIdLabelAr: 'معرّف الحاوية (Container ID)',
    trackingIdLabelEn: 'Container ID',
    trackingIdPlaceholder: 'GTM-XXXXXXX',
    trackingIdPattern: /^GTM-[A-Z0-9]{4,12}$/i,
    officialScriptUrl: 'https://www.googletagmanager.com/gtm.js',
    descriptionAr: 'إدارة وسوم التتبع والتسويق مركزياً عبر حاوية GTM.',
    descriptionEn: 'Centralized marketing tag container via Google Tag Manager.',
  },
  google_ads: {
    id: 'google_ads',
    nameAr: 'Google Ads',
    nameEn: 'Google Ads',
    category: 'ads',
    shortMark: 'AD',
    brandBg: '#1A73E8',
    brandFg: '#FFFFFF',
    trackingIdLabelAr: 'معرّف الإعلان (Conversion ID)',
    trackingIdLabelEn: 'Conversion ID',
    trackingIdPlaceholder: 'AW-123456789',
    trackingIdPattern: /^AW-[0-9]{6,15}$/i,
    secondaryIdLabelAr: 'وسم التحويل (Conversion Label)',
    secondaryIdLabelEn: 'Conversion Label',
    secondaryIdPlaceholder: 'AbCdEfGhIjKlMnOp',
    officialScriptUrl: 'https://www.googletagmanager.com/gtag/js',
    descriptionAr: 'تتبع تحويلات حملات إعلانات Google وإعادة الاستهداف.',
    descriptionEn: 'Google Ads remarketing and conversion tracking.',
  },
  gsc: {
    id: 'gsc',
    nameAr: 'Google Search Console',
    nameEn: 'Google Search Console',
    category: 'seo',
    shortMark: 'SC',
    brandBg: '#137333',
    brandFg: '#FFFFFF',
    trackingIdLabelAr: 'رمز التحقق (Site Verification Token)',
    trackingIdLabelEn: 'Verification Meta Content',
    trackingIdPlaceholder: 'google-site-verification token',
    trackingIdPattern: /^[A-Za-z0-9._-]{16,128}$/,
    officialScriptUrl: null,
    descriptionAr: 'إضافة وسم google-site-verification لإثبات ملكية المنيو في محرك بحث Google.',
    descriptionEn: 'Emits the official google-site-verification meta tag on the restaurant menu.',
  },
  meta_pixel: {
    id: 'meta_pixel',
    nameAr: 'Meta Pixel (Facebook / Instagram)',
    nameEn: 'Meta Pixel',
    category: 'ads',
    shortMark: 'FB',
    brandBg: '#0866FF',
    brandFg: '#FFFFFF',
    trackingIdLabelAr: 'معرّف البكسل (Pixel ID)',
    trackingIdLabelEn: 'Pixel ID',
    trackingIdPlaceholder: '123456789012345',
    trackingIdPattern: /^[0-9]{10,20}$/,
    officialScriptUrl: 'https://connect.facebook.net/en_US/fbevents.js',
    descriptionAr: 'قياس زيارات وحملات إنستغرام وفيسبوك عبر Meta Pixel الرسمي.',
    descriptionEn: 'Official Meta Pixel for Instagram & Facebook campaign attribution.',
  },
  tiktok_pixel: {
    id: 'tiktok_pixel',
    nameAr: 'TikTok Pixel',
    nameEn: 'TikTok Pixel',
    category: 'ads',
    shortMark: 'TT',
    brandBg: '#111111',
    brandFg: '#FFFFFF',
    trackingIdLabelAr: 'معرّف بكسل تيك توك (Pixel ID)',
    trackingIdLabelEn: 'Pixel ID',
    trackingIdPlaceholder: 'C1234567890ABCDEF',
    trackingIdPattern: /^[A-Za-z0-9]{8,32}$/,
    officialScriptUrl: 'https://analytics.tiktok.com/i18n/pixel/events.js',
    descriptionAr: 'قياس زيارات المنيو والتفاعل مع إعلانات TikTok دون تتبع الطلبات.',
    descriptionEn: 'Official TikTok Pixel for non-financial menu visits and engagement.',
  },
  snapchat_pixel: {
    id: 'snapchat_pixel',
    nameAr: 'Snapchat Pixel',
    nameEn: 'Snapchat Pixel',
    category: 'ads',
    shortMark: 'SN',
    brandBg: '#FFFC00',
    brandFg: '#111111',
    trackingIdLabelAr: 'معرّف بكسل سناب شات (Pixel ID)',
    trackingIdLabelEn: 'Pixel ID',
    trackingIdPlaceholder: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    trackingIdPattern: /^[a-fA-F0-9-]{16,40}$/,
    officialScriptUrl: 'https://sc-static.net/scevent.min.js',
    descriptionAr: 'تتبع حملات Snapchat الإعلانية وإعادة استهداف زوار المنيو.',
    descriptionEn: 'Official Snapchat Pixel (snaptr) for menu visitors and conversions.',
  },
  clarity: {
    id: 'clarity',
    nameAr: 'Microsoft Clarity',
    nameEn: 'Microsoft Clarity',
    category: 'heatmaps',
    shortMark: 'CL',
    brandBg: '#0078D4',
    brandFg: '#FFFFFF',
    trackingIdLabelAr: 'معرّف المشروع (Project ID)',
    trackingIdLabelEn: 'Project ID',
    trackingIdPlaceholder: 'abcdefghij',
    trackingIdPattern: /^[A-Za-z0-9]{6,20}$/,
    officialScriptUrl: 'https://www.clarity.ms/tag/',
    descriptionAr: 'خرائط الحرارة وتسجيلات الجلسات لتحسين تجربة التصفح والطلب.',
    descriptionEn: 'Heatmaps and session UX analytics via Microsoft Clarity.',
  },
  whatsapp_business: {
    id: 'whatsapp_business',
    nameAr: 'WhatsApp Business',
    nameEn: 'WhatsApp Business',
    category: 'messaging',
    shortMark: 'WA',
    brandBg: '#128C7E',
    brandFg: '#FFFFFF',
    brandIdLabelAr: 'معرّف حساب واتساب للأعمال (WABA ID)',
    brandIdLabelEn: 'WhatsApp Business Account ID',
    brandIdPlaceholder: '104928374650192',
    trackingIdLabelAr: 'رقم واتساب للأعمال (E.164)',
    trackingIdLabelEn: 'Business WhatsApp Number',
    trackingIdPlaceholder: '+966500000000',
    trackingIdPattern: /^\+?[0-9]{8,16}$/,
    secondaryIdLabelAr: 'معرّف رقم الهاتف في Cloud API (Phone Number ID)',
    secondaryIdLabelEn: 'Cloud API Phone Number ID',
    secondaryIdPlaceholder: '109283746501928',
    officialScriptUrl: null,
    requiresServerEnv: ['WHATSAPP_CLOUD_ACCESS_TOKEN', 'WHATSAPP_WEBHOOK_VERIFY_TOKEN'],
    descriptionAr: 'ربط رقم واتساب للأعمال وتتبع نقرات واتساب وحالة Cloud API الرسمية.',
    descriptionEn: 'WhatsApp Business configuration, click attribution, and Cloud API readiness.',
  },
};

export function isMarketingProvider(value: string): value is MarketingProvider {
  return (MARKETING_PROVIDERS as readonly string[]).includes(value);
}

/**
 * Validates provider identifiers against strict allowlists so untrusted input
 * can never break out of script literals or inject arbitrary JS/HTML.
 */
export function validateMarketingIdentifier(
  provider: MarketingProvider,
  trackingId: string | null | undefined,
  brandId?: string | null,
  secondaryId?: string | null,
): { ok: true } | { ok: false; errorAr: string; errorEn: string } {
  const meta = MARKETING_PROVIDER_META[provider];
  const trimmedTracking = (trackingId ?? '').trim();
  if (!trimmedTracking) {
    return {
      ok: false,
      errorAr: `يرجى إدخال ${meta.trackingIdLabelAr} قبل التفعيل.`,
      errorEn: `Please enter ${meta.trackingIdLabelEn}.`,
    };
  }
  if (!meta.trackingIdPattern.test(trimmedTracking)) {
    return {
      ok: false,
      errorAr: `صيغة ${meta.trackingIdLabelAr} غير صالحة (مثال: ${meta.trackingIdPlaceholder}).`,
      errorEn: `Invalid ${meta.trackingIdLabelEn} format (expected e.g. ${meta.trackingIdPlaceholder}).`,
    };
  }
  if (brandId && brandId.trim() && !/^[A-Za-z0-9._-]{1,64}$/.test(brandId.trim())) {
    return {
      ok: false,
      errorAr: 'معرّف البراند يحتوي على أحرف غير مسموح بها.',
      errorEn: 'Brand ID contains invalid characters.',
    };
  }
  if (secondaryId && secondaryId.trim() && !/^[A-Za-z0-9._-]{1,80}$/.test(secondaryId.trim())) {
    return {
      ok: false,
      errorAr: 'المعرّف الإضافي يحتوي على أحرف غير مسموح بها.',
      errorEn: 'Secondary identifier contains invalid characters.',
    };
  }
  return { ok: true };
}

export function validateOfficialScriptUrl(provider: MarketingProvider, scriptUrl: string | null | undefined): string | null {
  const meta = MARKETING_PROVIDER_META[provider];
  const trimmed = (scriptUrl ?? '').trim();
  if (!trimmed) return meta.officialScriptUrl;
  if (!meta.officialScriptUrl) return null;
  try {
    const parsed = new URL(trimmed);
    const official = new URL(meta.officialScriptUrl);
    if (parsed.protocol !== 'https:' || parsed.hostname !== official.hostname) {
      throw new Error('Disallowed host');
    }
    return parsed.toString();
  } catch {
    throw new Error(`يُسمح فقط برابط السكربت الرسمي للمزود (${meta.officialScriptUrl}).`);
  }
}

export interface PublicMarketingTracker {
  provider: MarketingProvider;
  brandId: string | null;
  trackingId: string;
  secondaryId: string | null;
  scriptUrl: string | null;
  consentRequired: boolean;
  respectDnt: boolean;
}

/**
 * NORIVA V5 §16 — Strict Non-Financial Marketing Policy.
 *
 * External ad/analytics scripts (Metricool, GA4, GTM, Google Ads, Meta,
 * TikTok, Snapchat, Clarity) may receive ONLY non-financial engagement events
 * (page visits, menu/category/item views, search, banner/offer/channel clicks).
 * Financial data (Purchase events, order values, revenue, sales totals, ROAS,
 * item cost, or margin) is STRICTLY FORBIDDEN from ever being dispatched to
 * external marketing platforms.
 */
export const NON_FINANCIAL_MARKETING_POLICY = {
  allowPurchaseEvents: false,
  allowOrderValues: false,
  allowRevenueExport: false,
  allowRoasTransmission: false,
  allowedEngagementEvents: [
    'page_view',
    'menu_view',
    'category_view',
    'item_view',
    'search',
    'banner_click',
    'offer_click',
    'whatsapp_click',
    'call_click',
    'delivery_channel_click',
  ],
} as const;

export const FORBIDDEN_FINANCIAL_EVENT_NAMES = new Set([
  'purchase',
  'completepayment',
  'placeanorder',
  'checkout',
  'begin_checkout',
  'add_payment_info',
  'revenue',
  'sale',
  'order_completed',
  'roas',
]);

export const FORBIDDEN_FINANCIAL_PAYLOAD_KEYS = new Set([
  'value',
  'revenue',
  'order_value',
  'orderValue',
  'total',
  'subtotal',
  'price',
  'amount',
  'currency',
  'transaction_id',
  'transactionId',
  'order_id',
  'orderId',
  'roas',
  'cost',
  'margin',
  'profit',
]);

export function isForbiddenFinancialEvent(eventName: string): boolean {
  return FORBIDDEN_FINANCIAL_EVENT_NAMES.has(eventName.trim().toLowerCase().replace(/[\s-]+/g, '_'));
}

export function sanitizeExternalMarketingPayload(
  payload: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const safe: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(payload)) {
    const normalized = key.trim().toLowerCase();
    if (
      FORBIDDEN_FINANCIAL_PAYLOAD_KEYS.has(key) ||
      FORBIDDEN_FINANCIAL_PAYLOAD_KEYS.has(normalized) ||
      normalized.includes('revenue') ||
      normalized.includes('price') ||
      normalized.includes('amount') ||
      normalized.includes('roas') ||
      normalized.includes('cost') ||
      normalized.includes('margin') ||
      normalized.includes('purchase')
    ) {
      continue;
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      safe[key] = value;
    }
  }
  return safe;
}

