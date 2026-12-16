import { prisma } from '@/server/db/client';
import {
  requireTenantContext,
  TenantAccessError,
  type AuthenticatedUser,
} from '@/server/tenancy/context';
import { ValidationError } from '@/server/admin/business-service';
import { recordAudit } from '@/server/audit/log';
import { invalidateProfile } from '@/server/profile/cache';
import {
  buildTrackedChannelUrl,
  CHANNEL_METADATA,
  estimateChannelPricing,
  resolveChannelBySlugOrName,
  SALES_CHANNELS,
  type SalesChannelMetadata,
  type SalesChannelName,
} from '@/lib/channel-pricing';
import { parsePriceToMinor } from '@/lib/money';
import { getEnv } from '@/lib/env';
import { clientIp, deviceCategory, visitorHash } from '@/server/analytics/privacy';

const BUSINESS_SCOPE_KEY = '__business__';

function isBuiltInChannel(value: string): value is SalesChannelName {
  return (SALES_CHANNELS as readonly string[]).includes(value);
}

function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    throw new ValidationError('الرابط يجب أن يبدأ بـ https:// أو http:// بشكل صحيح.');
  }
}

export function diagnoseChannelApiCredentials(
  channel: SalesChannelName,
  customEnvPrefix?: string | null,
) {
  const meta = CHANNEL_METADATA[channel];
  if (meta.apiSupport === 'NATIVE_DIRECT') {
    return {
      apiSupport: meta.apiSupport,
      credentialsConfigured: true,
      missingEnvVars: [] as string[],
      statusLabelAr: 'متصل مدمجاً (قناة مباشرة)',
    };
  }

  const requiredVars = customEnvPrefix
    ? [`${customEnvPrefix}_API_KEY`, `${customEnvPrefix}_API_BASE_URL`]
    : meta.requiredEnvVars;

  const missingEnvVars = requiredVars.filter((key) => {
    const val = process.env[key];
    return !val || val.trim().length === 0;
  });

  const credentialsConfigured = requiredVars.length > 0 && missingEnvVars.length === 0;
  return {
    apiSupport: meta.apiSupport,
    credentialsConfigured,
    missingEnvVars,
    statusLabelAr: credentialsConfigured
      ? 'بيانات الربط مهيأة (API جاهز)'
      : meta.apiSupport === 'OFFICIAL_API_SUPPORTED'
        ? 'يتطلب بيانات API رسمية (غير مفعّل بعد)'
        : 'رابط + تسعير + تصدير (API مقيد للشركاء)',
  };
}

function orderChannelFromType(orderType: string): SalesChannelName {
  if (orderType === 'takeaway') return 'Pickup';
  if (orderType === 'delivery') return 'Direct Delivery';
  return 'Website';
}

export async function getDeliveryPlatformsWorkspace(
  user: AuthenticatedUser,
  businessId: string,
  requestedBranchId?: string | null,
) {
  const context = await requireTenantContext(user, businessId, 'VIEWER');

  const [business, branches] = await Promise.all([
    prisma.business.findUnique({
      where: { id: context.businessId },
      select: { id: true, publicId: true, nameAr: true, nameEn: true, currency: true, whatsapp: true },
    }),
    prisma.branch.findMany({
      where: { businessId: context.businessId, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { nameAr: 'asc' }],
      select: { id: true, key: true, nameAr: true, nameEn: true, isActive: true },
    }),
  ]);
  if (!business) throw new TenantAccessError();

  const activeBranch = requestedBranchId
    ? (branches.find((b) => b.id === requestedBranchId) ?? null)
    : null;
  if (requestedBranchId && !activeBranch) {
    throw new TenantAccessError('الفرع المطلوب غير موجود في هذا المطعم.');
  }

  const scopeKey = activeBranch ? activeBranch.id : BUSINESS_SCOPE_KEY;
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [configs, listings, branchListings, clicks, orders, syncRuns, items] = await Promise.all([
    prisma.branchChannelConfig.findMany({
      where: {
        businessId: context.businessId,
        scopeKey: activeBranch ? { in: [BUSINESS_SCOPE_KEY, activeBranch.id] } : BUSINESS_SCOPE_KEY,
      },
    }),
    prisma.channelListing.findMany({
      where: { item: { businessId: context.businessId } },
      include: { item: { select: { id: true, costMinor: true } } },
    }),
    activeBranch
      ? prisma.branchChannelListing.findMany({ where: { branchId: activeBranch.id } })
      : Promise.resolve([]),
    prisma.channelClickEvent.findMany({
      where: {
        businessId: context.businessId,
        createdAt: { gte: since30d },
        ...(activeBranch ? { branchId: activeBranch.id } : {}),
      },
      select: {
        channel: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true,
        visitorHash: true,
      },
    }),
    prisma.customerOrder.findMany({
      where: {
        businessId: context.businessId,
        createdAt: { gte: since30d },
        status: { not: 'CANCELLED' },
        ...(activeBranch ? { branchKey: activeBranch.key } : {}),
      },
      select: {
        orderType: true,
        totalMinor: true,
        subtotalMinor: true,
        deliveryFeeMinor: true,
      },
    }),
    prisma.channelSyncRun.findMany({
      where: {
        businessId: context.businessId,
        ...(activeBranch ? { branchId: activeBranch.id } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: { user: { select: { name: true } } },
    }),
    prisma.menuItem.findMany({
      where: { businessId: context.businessId, availability: { not: 'HIDDEN' } },
      select: { id: true, itemCode: true, nameAr: true, priceMinor: true, costMinor: true },
      orderBy: { nameAr: 'asc' },
      take: 120,
    }),
  ]);

  const bizConfigMap = new Map(configs.filter((c) => c.scopeKey === BUSINESS_SCOPE_KEY).map((c) => [c.channel, c]));
  const branchConfigMap = new Map(
    activeBranch ? configs.filter((c) => c.scopeKey === activeBranch.id).map((c) => [c.channel, c]) : [],
  );

  const publicBase = getEnv().PUBLIC_URL.replace(/\/$/, '');

  // Aggregate outbound clicks per channel (strictly separate from orders!).
  const clicksByChannel = new Map<string, { clicks: number; visitors: Set<string> }>();
  const utmMap = new Map<string, { channel: string; source: string; medium: string; campaign: string; clicks: number }>();
  for (const click of clicks) {
    const stat = clicksByChannel.get(click.channel) ?? { clicks: 0, visitors: new Set<string>() };
    stat.clicks += 1;
    if (click.visitorHash) stat.visitors.add(click.visitorHash);
    clicksByChannel.set(click.channel, stat);

    if (click.utmCampaign || click.utmSource) {
      const key = `${click.channel}|${click.utmSource ?? ''}|${click.utmMedium ?? ''}|${click.utmCampaign ?? ''}`;
      const existing = utmMap.get(key) ?? {
        channel: click.channel,
        source: click.utmSource ?? '—',
        medium: click.utmMedium ?? '—',
        campaign: click.utmCampaign ?? '—',
        clicks: 0,
      };
      existing.clicks += 1;
      utmMap.set(key, existing);
    }
  }

  // Aggregate confirmed direct orders & actual revenue per channel.
  const ordersByChannel = new Map<string, { confirmedOrders: number; actualRevenueMinor: number }>();
  for (const ord of orders) {
    const resolvedChannel = orderChannelFromType(ord.orderType);
    const stat = ordersByChannel.get(resolvedChannel) ?? { confirmedOrders: 0, actualRevenueMinor: 0 };
    stat.confirmedOrders += 1;
    stat.actualRevenueMinor += ord.totalMinor;
    ordersByChannel.set(resolvedChannel, stat);
  }

  // Aggregate channel catalogue listings (reusing existing ChannelListing + BranchChannelListing!)
  const listingsByChannel = new Map<
    string,
    { count: number; availableCount: number; totalPriceMinor: number; totalSettlementMinor: number; totalContributionMinor: number; costedCount: number }
  >();
  for (const row of listings) {
    const agg = listingsByChannel.get(row.channel) ?? {
      count: 0,
      availableCount: 0,
      totalPriceMinor: 0,
      totalSettlementMinor: 0,
      totalContributionMinor: 0,
      costedCount: 0,
    };
    const branchOv = branchListings.find((o) => o.itemId === row.itemId && o.channel === row.channel);
    const effectivePrice = branchOv?.priceMinor ?? row.priceMinor;
    const effectiveDiscount = branchOv?.discountMinor ?? row.discountMinor;
    const effectiveAvail = branchOv?.available ?? row.available;

    agg.count += 1;
    if (effectiveAvail) agg.availableCount += 1;
    agg.totalPriceMinor += effectivePrice;
    const est = estimateChannelPricing({
      priceMinor: effectivePrice,
      discountMinor: effectiveDiscount,
      costMinor: row.item.costMinor ?? 0,
      deliveryMinor: branchOv?.deliveryMinor ?? row.deliveryMinor,
      fixedPaymentMinor: branchOv?.fixedPaymentMinor ?? row.fixedPaymentMinor,
      commissionRate: (branchOv?.commissionBps ?? row.commissionBps) / 100,
      paymentRate: (branchOv?.paymentBps ?? row.paymentBps) / 100,
      taxOnFeesRate: (branchOv?.feeTaxBps ?? row.feeTaxBps) / 100,
    });
    if (est) {
      agg.totalSettlementMinor += est.settlementMinor;
      if (row.item.costMinor !== null) {
        agg.totalContributionMinor += est.contributionMinor;
        agg.costedCount += 1;
      }
    }
    listingsByChannel.set(row.channel, agg);
  }

  const buildPlatformVM = (channel: string, meta: SalesChannelMetadata, isCustom: boolean) => {
    const directRow = activeBranch ? branchConfigMap.get(channel) : bizConfigMap.get(channel);
    const inheritedRow = activeBranch ? bizConfigMap.get(channel) : undefined;
    const row = directRow ?? inheritedRow;

    const commissionBps = row?.commissionBps ?? meta.defaultCommissionBps;
    const paymentBps = row?.paymentBps ?? meta.defaultPaymentBps;
    const fixedPaymentMinor = row?.fixedPaymentMinor ?? 0;
    const feeTaxBps = row?.feeTaxBps ?? meta.defaultFeeTaxBps;
    const deliveryChargeMinor = row?.deliveryChargeMinor ?? meta.defaultDeliveryMinor;
    const promoContributionBps = row?.promoContributionBps ?? meta.defaultPromoContributionBps;
    const targetMarginBps = row?.targetMarginBps ?? meta.defaultTargetMarginBps;
    const lowMarginAlertBps = row?.lowMarginAlertBps ?? meta.defaultLowMarginAlertBps;

    const isEnabled = directRow ? directRow.isEnabled : (inheritedRow?.isEnabled ?? (isCustom ? true : meta.category === 'direct'));
    const showOnStorefront = directRow ? directRow.showOnStorefront : (inheritedRow?.showOnStorefront ?? true);

    const branchParam = activeBranch ? `?branch=${encodeURIComponent(activeBranch.key)}` : '';
    const trackedLink = `${publicBase}/go/${business.publicId}/${isCustom ? encodeURIComponent(channel) : meta.slug}${branchParam}`;
    const qrDownloadUrl = `/admin/businesses/${business.id}/channels/qr?channel=${encodeURIComponent(channel)}${activeBranch ? `&branchId=${encodeURIComponent(activeBranch.id)}` : ''}`;

    const clickStat = clicksByChannel.get(channel);
    const orderStat = ordersByChannel.get(channel);
    const listStat = listingsByChannel.get(channel);
    const apiEnvPrefix = directRow?.apiEnvPrefix ?? inheritedRow?.apiEnvPrefix ?? '';
    const apiDiag = isBuiltInChannel(channel)
      ? diagnoseChannelApiCredentials(channel, apiEnvPrefix || null)
      : {
          apiSupport: 'PARTNER_API_RESTRICTED',
          credentialsConfigured: Boolean(apiEnvPrefix && process.env[`${apiEnvPrefix}_API_KEY`]),
          missingEnvVars: apiEnvPrefix ? [`${apiEnvPrefix}_API_KEY`] : ['CUSTOM_PLATFORM_API_KEY'],
          statusLabelAr: 'رابط + تسعير + تصدير (منصة مخصصة)',
        };

    const unitEconomics100 = estimateChannelPricing({
      priceMinor: 10000,
      discountMinor: 0,
      costMinor: 0,
      deliveryMinor: deliveryChargeMinor,
      fixedPaymentMinor,
      commissionRate: commissionBps / 100,
      paymentRate: paymentBps / 100,
      taxOnFeesRate: feeTaxBps / 100,
      promoContributionRate: promoContributionBps / 100,
    });

    const storeUrl = directRow?.storeUrl ?? inheritedRow?.storeUrl ?? '';
    const orderingUrl = directRow?.orderingUrl ?? inheritedRow?.orderingUrl ?? '';

    return {
      channel,
      meta,
      scopeKey,
      hasDirectScopeConfig: Boolean(directRow),
      isEnabled,
      showOnStorefront,
      isCustomPlatform: isCustom,
      platformRestaurantId: directRow?.platformRestaurantId ?? inheritedRow?.platformRestaurantId ?? '',
      platformBranchId: directRow?.platformBranchId ?? '',
      storeUrl,
      orderingUrl,
      logoUrl: directRow?.logoUrl ?? inheritedRow?.logoUrl ?? '',
      commissionBps,
      paymentBps,
      fixedPaymentMinor,
      feeTaxBps,
      deliveryChargeMinor,
      promoContributionBps,
      targetMarginBps,
      lowMarginAlertBps,
      utmSource: directRow?.utmSource ?? inheritedRow?.utmSource ?? meta.slug,
      utmMedium: directRow?.utmMedium ?? inheritedRow?.utmMedium ?? 'digital_menu',
      utmCampaign: directRow?.utmCampaign ?? inheritedRow?.utmCampaign ?? (activeBranch ? `branch_${activeBranch.key}` : 'main_menu'),
      utmContent: directRow?.utmContent ?? inheritedRow?.utmContent ?? '',
      apiEndpoint: directRow?.apiEndpoint ?? inheritedRow?.apiEndpoint ?? '',
      apiEnvPrefix,
      menuSyncEnabled: directRow?.menuSyncEnabled ?? false,
      orderSyncEnabled: directRow?.orderSyncEnabled ?? false,
      settlementSyncEnabled: directRow?.settlementSyncEnabled ?? false,
      lastSyncStatus: directRow?.lastSyncStatus ?? (apiDiag.credentialsConfigured ? 'READY' : 'NOT_CONFIGURED'),
      lastSyncAt: directRow?.lastSyncAt ?? null,
      lastSyncMessage: directRow?.lastSyncMessage ?? null,
      notes: directRow?.notes ?? inheritedRow?.notes ?? '',
      trackedLink,
      qrDownloadUrl,
      apiDiag,
      connectivityStages: {
        externalLinkConnected: Boolean(orderingUrl || storeUrl),
        outboundClickTrackingEnabled: Boolean(isEnabled && (Boolean(orderingUrl || storeUrl) || meta.category === 'direct')),
        officialApiCredentialsConfigured: apiDiag.credentialsConfigured,
        apiConnectionVerified: Boolean(directRow?.apiConnectionVerified ?? inheritedRow?.apiConnectionVerified ?? false),
        menuSyncEnabled: Boolean(directRow?.menuSyncEnabled ?? false),
        orderSyncEnabled: Boolean(directRow?.orderSyncEnabled ?? false),
        settlementReconciliationEnabled: Boolean(directRow?.settlementSyncEnabled ?? false),
      },
      unitEconomics100,
      metrics30d: {
        outboundClicks: clickStat?.clicks ?? 0,
        uniqueClickVisitors: clickStat?.visitors.size ?? 0,
        confirmedOrders: orderStat?.confirmedOrders ?? 0,
        actualRevenueMinor: orderStat?.actualRevenueMinor ?? 0,
        listedItems: listStat?.count ?? 0,
        availableItems: listStat?.availableCount ?? 0,
      },
    };
  };

  const builtInPlatforms = SALES_CHANNELS.map((ch) => buildPlatformVM(ch, CHANNEL_METADATA[ch], false));

  const customChannelNames = Array.from(
    new Set(configs.filter((c) => c.isCustomPlatform && !isBuiltInChannel(c.channel)).map((c) => c.channel)),
  );
  const customPlatforms = customChannelNames.map((channel) => {
    const row = (activeBranch ? branchConfigMap.get(channel) : bizConfigMap.get(channel)) ?? bizConfigMap.get(channel);
    const slug = channel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
    const nameAr = row?.displayNameAr || channel;
    const nameEn = row?.displayNameEn || channel;
    const customMeta: SalesChannelMetadata = {
      name: channel as SalesChannelName,
      slug,
      nameAr,
      nameEn,
      category: 'aggregator',
      shortMark: nameEn.slice(0, 2).toUpperCase(),
      brandBg: '#174575',
      brandFg: '#FFFFFF',
      defaultCommissionBps: row?.commissionBps ?? 1500,
      defaultPaymentBps: row?.paymentBps ?? 0,
      defaultFeeTaxBps: row?.feeTaxBps ?? 1500,
      defaultDeliveryMinor: row?.deliveryChargeMinor ?? 0,
      defaultPromoContributionBps: row?.promoContributionBps ?? 0,
      defaultTargetMarginBps: row?.targetMarginBps ?? 2500,
      defaultLowMarginAlertBps: row?.lowMarginAlertBps ?? 1000,
      apiSupport: 'PARTNER_API_RESTRICTED',
      supportsMenuSync: false,
      supportsOrderSync: false,
      supportsSettlementReconciliation: false,
      requiredEnvVars: [],
      apiNoteAr: 'منصة توصيل مخصصة — يدعم روابط التتبع والأسعار والـ QR؛ أي مزامنة API تتطلب بيانات ربط رسمية.',
      apiNoteEn: 'Custom delivery platform — tracked links, QR, and independent pricing supported.',
    };
    return buildPlatformVM(channel, customMeta, true);
  });

  const utmCampaigns = Array.from(utmMap.values())
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 20);

  return {
    business,
    branches,
    activeBranch,
    scopeKey,
    platforms: [...builtInPlatforms, ...customPlatforms],
    utmCampaigns,
    syncRuns,
    items,
  };
}

export async function saveBranchChannelConfig(
  user: AuthenticatedUser,
  businessId: string,
  data: FormData,
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  const rawChannel = String(data.get('channel') ?? '').trim();
  const isCustomFlag = data.get('isCustomPlatform') === 'on' || data.get('isCustomPlatform') === 'true';
  const builtIn = isBuiltInChannel(rawChannel);
  if (!builtIn && (!isCustomFlag || rawChannel.length < 2 || rawChannel.length > 60)) {
    throw new ValidationError('اختر قناة بيع معتمدة أو أدخل اسم منصة مخصصة (حرفان على الأقل).');
  }
  const channel = rawChannel;

  const rawBranchId = String(data.get('branchId') ?? '').trim() || null;
  if (rawBranchId) {
    const branch = await prisma.branch.findFirst({
      where: { id: rawBranchId, businessId: context.businessId, deletedAt: null },
      select: { id: true },
    });
    if (!branch) throw new TenantAccessError('الفرع غير موجود أو لا ينتمي لهذا المطعم.');
  }

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: context.businessId },
    select: { currency: true, publicId: true },
  });

  const parseRate = (key: string, fallback = '0') => {
    const raw = String(data.get(key) ?? fallback).trim() || fallback;
    const val = parsePriceToMinor(raw, 'SAR');
    if (val === null || val < 0 || val > 10000) throw new ValidationError('أدخل نسباً صحيحة بين 0 و 100%.');
    return val;
  };
  const parseAmount = (key: string, fallback = '0') => {
    const raw = String(data.get(key) ?? fallback).trim() || fallback;
    const val = parsePriceToMinor(raw, business.currency);
    if (val === null || val < 0) throw new ValidationError('أدخل مبالغ صحيحة غير سالبة.');
    return val;
  };

  const scopeKey = rawBranchId ?? BUSINESS_SCOPE_KEY;
  const storeUrl = sanitizeHttpUrl(String(data.get('storeUrl') ?? ''));
  const orderingUrl = sanitizeHttpUrl(String(data.get('orderingUrl') ?? ''));
  const logoUrl = sanitizeHttpUrl(String(data.get('logoUrl') ?? ''));
  const apiEndpoint = sanitizeHttpUrl(String(data.get('apiEndpoint') ?? ''));
  const apiEnvPrefix =
    String(data.get('apiEnvPrefix') ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '')
      .slice(0, 40) || null;

  const apiDiag = isBuiltInChannel(channel)
    ? diagnoseChannelApiCredentials(channel, apiEnvPrefix)
    : {
        credentialsConfigured: Boolean(apiEnvPrefix && process.env[`${apiEnvPrefix}_API_KEY`]),
      };

  const payload = {
    isEnabled: data.get('isEnabled') === 'on' || data.get('isEnabled') === 'true',
    showOnStorefront: data.get('showOnStorefront') === 'on' || data.get('showOnStorefront') === 'true',
    isCustomPlatform: !builtIn,
    displayNameAr: String(data.get('displayNameAr') ?? '').trim().slice(0, 80) || (!builtIn ? channel : null),
    displayNameEn: String(data.get('displayNameEn') ?? '').trim().slice(0, 80) || (!builtIn ? channel : null),
    platformRestaurantId: String(data.get('platformRestaurantId') ?? '').trim().slice(0, 120) || null,
    platformBranchId: String(data.get('platformBranchId') ?? '').trim().slice(0, 120) || null,
    storeUrl,
    orderingUrl,
    logoUrl,
    commissionBps: parseRate('commission', '0'),
    paymentBps: parseRate('payment', '0'),
    fixedPaymentMinor: parseAmount('fixedPayment', '0'),
    feeTaxBps: parseRate('feeTax', '15'),
    deliveryChargeMinor: parseAmount('deliveryCharge', '0'),
    promoContributionBps: parseRate('promoContribution', '0'),
    targetMarginBps: parseRate('targetMargin', '25'),
    lowMarginAlertBps: parseRate('lowMarginAlert', '10'),
    utmSource: String(data.get('utmSource') ?? '').trim().slice(0, 80) || null,
    utmMedium: String(data.get('utmMedium') ?? '').trim().slice(0, 80) || null,
    utmCampaign: String(data.get('utmCampaign') ?? '').trim().slice(0, 80) || null,
    utmContent: String(data.get('utmContent') ?? '').trim().slice(0, 80) || null,
    apiEndpoint,
    apiEnvPrefix,
    menuSyncEnabled: data.get('menuSyncEnabled') === 'on' || data.get('menuSyncEnabled') === 'true',
    orderSyncEnabled: data.get('orderSyncEnabled') === 'on' || data.get('orderSyncEnabled') === 'true',
    settlementSyncEnabled: data.get('settlementSyncEnabled') === 'on' || data.get('settlementSyncEnabled') === 'true',
    lastSyncStatus: apiDiag.credentialsConfigured ? 'READY' : 'NOT_CONFIGURED',
    notes: String(data.get('notes') ?? '').trim().slice(0, 500) || null,
  };

  const saved = await prisma.branchChannelConfig.upsert({
    where: {
      businessId_scopeKey_channel: {
        businessId: context.businessId,
        scopeKey,
        channel,
      },
    },
    create: {
      businessId: context.businessId,
      branchId: rawBranchId,
      scopeKey,
      channel,
      ...payload,
    },
    update: payload,
  });

  await recordAudit({
    action: 'channel_agreement.updated',
    entity: 'branch_channel_config',
    entityId: saved.id,
    businessId: context.businessId,
    userId: user.id,
    metadata: {
      channel,
      scopeKey,
      isEnabled: saved.isEnabled,
      isCustomPlatform: saved.isCustomPlatform,
      commissionBps: saved.commissionBps,
    },
  });

  invalidateProfile(business.publicId);
  return saved;
}

/**
 * Reuses the existing `BranchChannelListing` model cleanly so per-branch channel
 * prices and availability stay unified with the Channel Pricing engine!
 */
export async function saveBranchChannelItemOverride(
  user: AuthenticatedUser,
  businessId: string,
  input: {
    branchId: string;
    itemId: string;
    channel: string;
    price: string;
    discount?: string;
    available: boolean;
  },
) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const channel = input.channel.trim();
  if (channel.length < 2 || channel.length > 60) {
    throw new ValidationError('اسم القناة غير صالح.');
  }

  const [branch, item, business, config] = await Promise.all([
    prisma.branch.findFirst({ where: { id: input.branchId, businessId: context.businessId, deletedAt: null }, select: { id: true } }),
    prisma.menuItem.findFirst({ where: { id: input.itemId, businessId: context.businessId }, select: { id: true, priceMinor: true } }),
    prisma.business.findUniqueOrThrow({ where: { id: context.businessId }, select: { currency: true } }),
    prisma.branchChannelConfig.findFirst({
      where: { businessId: context.businessId, channel, scopeKey: { in: [input.branchId, BUSINESS_SCOPE_KEY] } },
    }),
  ]);
  if (!branch) throw new TenantAccessError('الفرع غير موجود.');
  if (!item) throw new ValidationError('الصنف غير موجود.');

  const priceMinor = input.price.trim()
    ? parsePriceToMinor(input.price.trim(), business.currency)
    : (item.priceMinor ?? 0);
  const discountMinor = input.discount?.trim()
    ? parsePriceToMinor(input.discount.trim(), business.currency)
    : 0;

  if (priceMinor === null || priceMinor < 0) throw new ValidationError('سعر الفرع في القناة غير صالح.');
  if (discountMinor === null || discountMinor < 0 || discountMinor > priceMinor) {
    throw new ValidationError('خصم القناة لا يمكن أن يتجاوز السعر.');
  }

  const saved = await prisma.branchChannelListing.upsert({
    where: {
      branchId_itemId_channel: {
        branchId: branch.id,
        itemId: item.id,
        channel,
      },
    },
    create: {
      branchId: branch.id,
      itemId: item.id,
      channel,
      priceMinor,
      discountMinor,
      available: input.available,
      deliveryMinor: config?.deliveryChargeMinor ?? 0,
      fixedPaymentMinor: config?.fixedPaymentMinor ?? 0,
      commissionBps: config?.commissionBps ?? 0,
      paymentBps: config?.paymentBps ?? 0,
      feeTaxBps: config?.feeTaxBps ?? 1500,
    },
    update: {
      priceMinor,
      discountMinor,
      available: input.available,
    },
  });

  await recordAudit({
    action: 'channel_listing.updated',
    entity: 'branch_channel_listing',
    entityId: `${branch.id}:${item.id}:${channel}`,
    businessId: context.businessId,
    userId: user.id,
    metadata: { branchId: branch.id, itemId: item.id, channel, priceMinor, available: input.available },
  });

  return saved;
}

export async function triggerChannelSyncOperation(
  user: AuthenticatedUser,
  businessId: string,
  input: {
    branchId?: string | null;
    channel: string;
    operation: 'MENU_SYNC' | 'ORDER_SYNC' | 'SETTLEMENT_RECONCILIATION';
  },
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  const channel = input.channel.trim();
  const branchId = input.branchId || null;
  const scopeKey = branchId ?? BUSINESS_SCOPE_KEY;

  const config = await prisma.branchChannelConfig.findUnique({
    where: { businessId_scopeKey_channel: { businessId: context.businessId, scopeKey, channel } },
  });

  const diag = isBuiltInChannel(channel)
    ? diagnoseChannelApiCredentials(channel, config?.apiEnvPrefix)
    : {
        apiSupport: 'PARTNER_API_RESTRICTED',
        credentialsConfigured: Boolean(config?.apiEnvPrefix && process.env[`${config.apiEnvPrefix}_API_KEY`]),
        missingEnvVars: config?.apiEnvPrefix ? [`${config.apiEnvPrefix}_API_KEY`] : ['CUSTOM_PLATFORM_API_KEY'],
      };

  let status: 'SUCCEEDED' | 'BLOCKED_NO_CREDENTIALS' | 'UNSUPPORTED_API' | 'FAILED' = 'BLOCKED_NO_CREDENTIALS';
  let summary = '';
  let recordsCount = 0;

  if (diag.apiSupport === 'NATIVE_DIRECT') {
    if (input.operation === 'MENU_SYNC') {
      recordsCount = await prisma.menuItem.count({
        where: { businessId: context.businessId, availability: { not: 'HIDDEN' } },
      });
      status = 'SUCCEEDED';
      summary = `تمت مطابقة القائمة المباشرة بنجاح (${recordsCount} صنف متاح).`;
    } else if (input.operation === 'ORDER_SYNC') {
      recordsCount = await prisma.customerOrder.count({
        where: { businessId: context.businessId, status: { not: 'CANCELLED' } },
      });
      status = 'SUCCEEDED';
      summary = `تم التحقق من سجل الطلبات المؤكدة (${recordsCount} طلب مؤكد).`;
    } else {
      const agg = await prisma.customerOrder.aggregate({
        where: { businessId: context.businessId, status: { not: 'CANCELLED' } },
        _count: { id: true },
        _sum: { totalMinor: true },
      });
      recordsCount = agg._count.id;
      status = 'SUCCEEDED';
      summary = `تمت مطابقة التسوية المباشرة لـ ${recordsCount} طلب مؤكد.`;
    }
  } else if (!diag.credentialsConfigured) {
    status = 'BLOCKED_NO_CREDENTIALS';
    summary = `لم يتم تنفيذ مزامنة حقيقية مع ${channel}: بيانات اعتماد API الرسمية غير مهيأة على الخادم (${diag.missingEnvVars.join(', ')}).`;
  } else {
    status = 'UNSUPPORTED_API';
    summary = `بيانات اعتماد ${channel} مهيأة، لكن نقطة التكامل الرسمية تتطلب تفعيل Webhook / Partner API المعتمد من المنصة.`;
  }

  const run = await prisma.channelSyncRun.create({
    data: {
      businessId: context.businessId,
      branchId,
      channel,
      operation: input.operation,
      status,
      summary,
      recordsCount,
      triggeredBy: user.id,
    },
  });

  if (config) {
    await prisma.branchChannelConfig.update({
      where: { id: config.id },
      data: {
        lastSyncStatus: status === 'SUCCEEDED' ? 'SYNCED' : status,
        lastSyncAt: new Date(),
        lastSyncMessage: summary,
      },
    });
  }

  return run;
}

export async function getCentralizedDeliveryPlatformsDashboard(user: AuthenticatedUser) {
  const businesses =
    user.role === 'SUPER_ADMIN'
      ? await prisma.business.findMany({
          orderBy: { nameAr: 'asc' },
          select: {
            id: true,
            publicId: true,
            nameAr: true,
            nameEn: true,
            currency: true,
            status: true,
            _count: { select: { branches: true } },
          },
        })
      : (
          await prisma.businessMembership.findMany({
            where: { userId: user.id },
            include: {
              business: {
                select: {
                  id: true,
                  publicId: true,
                  nameAr: true,
                  nameEn: true,
                  currency: true,
                  status: true,
                  _count: { select: { branches: true } },
                },
              },
            },
          })
        ).map((m) => m.business);

  const ids = businesses.map((b) => b.id);
  if (ids.length === 0) {
    return {
      totals: { restaurants: 0, enabledPlatforms: 0, outboundClicks30d: 0, confirmedOrders30d: 0, actualRevenueMinor30d: 0 },
      rows: [],
    };
  }

  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [configs, clicks, orders] = await Promise.all([
    prisma.branchChannelConfig.findMany({
      where: { businessId: { in: ids }, isEnabled: true },
      select: { businessId: true, channel: true, scopeKey: true },
    }),
    prisma.channelClickEvent.groupBy({
      by: ['businessId'],
      where: { businessId: { in: ids }, createdAt: { gte: since30d } },
      _count: { id: true },
    }),
    prisma.customerOrder.groupBy({
      by: ['businessId'],
      where: { businessId: { in: ids }, createdAt: { gte: since30d }, status: { not: 'CANCELLED' } },
      _count: { id: true },
      _sum: { totalMinor: true },
    }),
  ]);

  const clickMap = new Map(clicks.map((c) => [c.businessId, c._count.id]));
  const orderMap = new Map(orders.map((o) => [o.businessId, { count: o._count.id, rev: o._sum.totalMinor ?? 0 }]));

  const rows = businesses.map((b) => {
    const enabled = Array.from(new Set(configs.filter((c) => c.businessId === b.id).map((c) => c.channel)));
    const ord = orderMap.get(b.id) ?? { count: 0, rev: 0 };
    return {
      businessId: b.id,
      publicId: b.publicId,
      nameAr: b.nameAr,
      nameEn: b.nameEn,
      currency: b.currency,
      status: b.status,
      branchCount: b._count.branches,
      enabledChannels: enabled,
      outboundClicks30d: clickMap.get(b.id) ?? 0,
      confirmedOrders30d: ord.count,
      actualRevenueMinor30d: ord.rev,
    };
  });

  return {
    totals: {
      restaurants: rows.length,
      enabledPlatforms: configs.length,
      outboundClicks30d: rows.reduce((s, r) => s + r.outboundClicks30d, 0),
      confirmedOrders30d: rows.reduce((s, r) => s + r.confirmedOrders30d, 0),
      actualRevenueMinor30d: rows.reduce((s, r) => s + r.actualRevenueMinor30d, 0),
    },
    rows,
  };
}

export async function resolveAndTrackPublicChannelClick(params: {
  publicId: string;
  channelParam: string;
  branchKey?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  headers: Headers;
}): Promise<{ destinationUrl: string; channel: string } | null> {
  const builtInChannel = resolveChannelBySlugOrName(params.channelParam);

  const business = await prisma.business.findFirst({
    where: { publicId: params.publicId, status: 'ACTIVE' },
    select: {
      id: true,
      publicId: true,
      whatsapp: true,
      branches: params.branchKey
        ? { where: { key: params.branchKey, isActive: true, deletedAt: null }, take: 1, select: { id: true, key: true, whatsapp: true } }
        : false,
    },
  });
  if (!business) return null;

  const branch = Array.isArray(business.branches) ? (business.branches[0] ?? null) : null;
  const decodedParam = decodeURIComponent(params.channelParam).trim();

  const configs = await prisma.branchChannelConfig.findMany({
    where: {
      businessId: business.id,
      scopeKey: branch ? { in: [BUSINESS_SCOPE_KEY, branch.id] } : BUSINESS_SCOPE_KEY,
      ...(builtInChannel ? { channel: builtInChannel } : { isCustomPlatform: true }),
    },
  });

  const matchingConfigs = builtInChannel
    ? configs
    : configs.filter((c) => {
        const slug = c.channel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return c.channel.toLowerCase() === decodedParam.toLowerCase() || slug === decodedParam.toLowerCase();
      });

  if (!builtInChannel && matchingConfigs.length === 0) return null;

  const branchCfg = branch ? matchingConfigs.find((c) => c.scopeKey === branch.id) : undefined;
  const bizCfg = matchingConfigs.find((c) => c.scopeKey === BUSINESS_SCOPE_KEY);
  const cfg = branchCfg ?? bizCfg;
  const channel = builtInChannel ?? cfg!.channel;
  const meta = builtInChannel ? CHANNEL_METADATA[builtInChannel] : null;
  const defaultSlug =
    meta?.slug ?? (channel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom');

  if (cfg && !cfg.isEnabled) return null;

  const publicBase = getEnv().PUBLIC_URL.replace(/\/$/, '');
  const menuFallback = `${publicBase}/m/${business.publicId}${branch ? `/b/${branch.key}` : ''}`;

  let rawTarget = cfg?.orderingUrl || cfg?.storeUrl || '';
  if (!rawTarget) {
    if (channel === 'WhatsApp') {
      const wa = (branch?.whatsapp || business.whatsapp || '').replace(/[^0-9]/g, '');
      rawTarget = wa ? `https://wa.me/${wa}` : menuFallback;
    } else {
      rawTarget = menuFallback;
    }
  }

  const utm = {
    source: params.utmSource || cfg?.utmSource || defaultSlug,
    medium: params.utmMedium || cfg?.utmMedium || 'digital_menu',
    campaign: params.utmCampaign || cfg?.utmCampaign || (branch ? `branch_${branch.key}` : 'direct_link'),
    content: params.utmContent || cfg?.utmContent || null,
  };

  const destinationUrl = buildTrackedChannelUrl(rawTarget, utm) ?? menuFallback;

  try {
    const ua = params.headers.get('user-agent');
    await prisma.channelClickEvent.create({
      data: {
        businessId: business.id,
        branchId: branch?.id ?? null,
        channel,
        destinationUrl: destinationUrl.slice(0, 500),
        utmSource: utm.source,
        utmMedium: utm.medium,
        utmCampaign: utm.campaign,
        utmContent: utm.content,
        referrer: params.headers.get('referer')?.slice(0, 250) ?? null,
        device: deviceCategory(ua),
        visitorHash: visitorHash({ ip: clientIp(params.headers), userAgent: ua, businessId: business.id }),
      },
    });
  } catch (error) {
    console.error('[channels] click tracking failed', error);
  }

  return { destinationUrl, channel };
}
