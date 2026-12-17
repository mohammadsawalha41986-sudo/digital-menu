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
  ASAD_METRICOOL_DEFAULTS,
  isMarketingProvider,
  MARKETING_PROVIDER_META,
  MARKETING_PROVIDERS,
  validateMarketingIdentifier,
  validateOfficialScriptUrl,
  type MarketingProvider,
  type VerificationStatus,
} from '@/lib/marketing-integrations';
import { estimateChannelPricing } from '@/lib/channel-pricing';
import { isNonFinancialMarketing, marketingReportRoas } from '@/lib/asad-marketing-report';
import { Prisma } from '@/generated/prisma/client';

const BUSINESS_SCOPE = '__business__';

export async function getMarketingIntegrationsWorkspace(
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
    throw new TenantAccessError('الفرع غير موجود.');
  }

  const effectiveBranchId = activeBranch?.id ?? null;

  const [configs, adSpends] = await Promise.all([
    prisma.marketingIntegration.findMany({
      where: {
        businessId: context.businessId,
        scopeKey: effectiveBranchId ? { in: [BUSINESS_SCOPE, effectiveBranchId] } : BUSINESS_SCOPE,
      },
    }),
    prisma.marketingAdSpend.findMany({
      where: {
        businessId: context.businessId,
        ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
      },
      orderBy: { periodEnd: 'desc' },
      take: 50,
    }),
  ]);

  const byScopeAndProvider = new Map<string, (typeof configs)[number]>();
  for (const cfg of configs) {
    byScopeAndProvider.set(`${cfg.scopeKey}:${cfg.provider}`, cfg);
  }

  const providers = MARKETING_PROVIDERS.map((provider) => {
    const meta = MARKETING_PROVIDER_META[provider];
    const scopeKey = effectiveBranchId ?? BUSINESS_SCOPE;
    const direct = byScopeAndProvider.get(`${scopeKey}:${provider}`);
    const inherited = effectiveBranchId ? byScopeAndProvider.get(`${BUSINESS_SCOPE}:${provider}`) : undefined;
    const row = direct ?? inherited;

    const missingEnvVars = (meta.requiresServerEnv ?? []).filter(
      (k) => !(process.env[k] && process.env[k]!.trim().length > 0),
    );

    // Asad's Metricool defaults apply STRICTLY to DG9PP1 only — NEVER reused for any other restaurant.
    const isAsadMetricool = business.publicId === ASAD_METRICOOL_DEFAULTS.publicId && provider === 'metricool';
    const { trackingIdPattern: _trackingIdPattern, ...serializableMeta } = meta;
    void _trackingIdPattern;

    return {
      provider,
      meta: serializableMeta,
      hasDirectScopeConfig: Boolean(direct),
      isEnabled: row?.isEnabled ?? false,
      brandId: row?.brandId ?? (isAsadMetricool ? ASAD_METRICOOL_DEFAULTS.brandId : ''),
      trackingId: row?.trackingId ?? (isAsadMetricool ? ASAD_METRICOOL_DEFAULTS.trackingHash : ''),
      secondaryId: row?.secondaryId ?? '',
      scriptUrl: row?.scriptUrl ?? meta.officialScriptUrl ?? '',
      consentRequired: row?.consentRequired ?? true,
      respectDnt: row?.respectDnt ?? true,
      verificationStatus: (row?.verificationStatus ?? 'UNCONFIGURED') as VerificationStatus,
      verifiedAt: row?.verifiedAt?.toISOString() ?? null,
      lastCheckedAt: row?.lastCheckedAt?.toISOString() ?? null,
      verificationEvidence: (row?.verificationEvidence ?? null) as Record<string, unknown> | null,
      notes: row?.notes ?? '',
      missingEnvVars,
    };
  });

  return {
    business,
    branches,
    selectedBranchId: effectiveBranchId,
    role: context.role,
    branchRestricted: false,
    providers,
    adSpends: adSpends.map((s) => ({
      id: s.id,
      provider: s.provider,
      campaignName: s.campaignName,
      utmCampaign: s.utmCampaign,
      periodStart: s.periodStart.toISOString().slice(0, 10),
      periodEnd: s.periodEnd.toISOString().slice(0, 10),
      spendMinor: s.spendMinor,
      currency: s.currency,
      source: s.source,
      notes: s.notes,
      branchId: s.branchId,
    })),
  };
}

export async function saveMarketingIntegration(
  user: AuthenticatedUser,
  businessId: string,
  input: {
    branchId?: string | null;
    provider: string;
    isEnabled: boolean;
    brandId?: string | null;
    trackingId?: string | null;
    secondaryId?: string | null;
    scriptUrl?: string | null;
    consentRequired?: boolean;
    respectDnt?: boolean;
    notes?: string | null;
  },
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  if (!isMarketingProvider(input.provider)) {
    throw new ValidationError('مزود التسويق أو التتبع غير مدعوم.');
  }
  const provider: MarketingProvider = input.provider;
  const effectiveBranchId = input.branchId || null;
  const scopeKey = effectiveBranchId ?? BUSINESS_SCOPE;

  if (effectiveBranchId) {
    const branch = await prisma.branch.findFirst({
      where: { id: effectiveBranchId, businessId: context.businessId, deletedAt: null },
      select: { id: true },
    });
    if (!branch) throw new ValidationError('الفرع غير موجود.');
  }

  const trimmedTracking = (input.trackingId ?? '').trim() || null;
  const trimmedBrand = (input.brandId ?? '').trim() || null;
  const trimmedSecondary = (input.secondaryId ?? '').trim() || null;

  if (input.isEnabled || trimmedTracking) {
    const check = validateMarketingIdentifier(provider, trimmedTracking, trimmedBrand, trimmedSecondary);
    if (!check.ok) throw new ValidationError(check.errorAr);
  }

  let safeScriptUrl: string | null = null;
  try {
    safeScriptUrl = validateOfficialScriptUrl(provider, input.scriptUrl);
  } catch (err) {
    throw new ValidationError(err instanceof Error ? err.message : 'رابط السكربت غير مسموح به.');
  }

  const business = await prisma.business.findUnique({
    where: { id: context.businessId },
    select: { publicId: true },
  });
  if (!business) throw new TenantAccessError();

  // Protect against accidental reuse of Asad's Metricool hash on another restaurant
  if (
    provider === 'metricool' &&
    trimmedTracking === ASAD_METRICOOL_DEFAULTS.trackingHash &&
    business.publicId !== ASAD_METRICOOL_DEFAULTS.publicId
  ) {
    throw new ValidationError('لا يُسمح بإعادة استخدام رمز تتبع Metricool الخاص بمطعم آخر؛ أدخل الرمز الخاص بهذا المطعم.');
  }

  const nextStatus: VerificationStatus = trimmedTracking ? 'CONFIGURED' : 'UNCONFIGURED';

  const saved = await prisma.marketingIntegration.upsert({
    where: {
      businessId_scopeKey_provider: {
        businessId: context.businessId,
        scopeKey,
        provider,
      },
    },
    create: {
      businessId: context.businessId,
      branchId: effectiveBranchId,
      scopeKey,
      provider,
      isEnabled: Boolean(input.isEnabled && trimmedTracking),
      brandId: trimmedBrand,
      trackingId: trimmedTracking,
      secondaryId: trimmedSecondary,
      scriptUrl: safeScriptUrl,
      consentRequired: input.consentRequired ?? true,
      respectDnt: input.respectDnt ?? true,
      verificationStatus: nextStatus,
      notes: (input.notes ?? '').trim() || null,
    },
    update: {
      isEnabled: Boolean(input.isEnabled && trimmedTracking),
      brandId: trimmedBrand,
      trackingId: trimmedTracking,
      secondaryId: trimmedSecondary,
      scriptUrl: safeScriptUrl,
      consentRequired: input.consentRequired ?? true,
      respectDnt: input.respectDnt ?? true,
      verificationStatus: nextStatus,
      verifiedAt: null,
      verificationEvidence: Prisma.DbNull,
      notes: (input.notes ?? '').trim() || null,
    },
  });

  await recordAudit({
    userId: user.id,
    businessId: context.businessId,
    action: 'marketing.integration.saved',
    entity: 'MarketingIntegration',
    entityId: saved.id,
    metadata: { provider, scopeKey, isEnabled: saved.isEnabled, hasTrackingId: Boolean(saved.trackingId) },
  });

  invalidateProfile(business.publicId);
  return saved;
}

export async function verifyMarketingIntegration(
  user: AuthenticatedUser,
  businessId: string,
  providerInput: string,
  requestedBranchId?: string | null,
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  if (!isMarketingProvider(providerInput)) {
    throw new ValidationError('مزود التتبع غير مدعوم.');
  }
  const provider: MarketingProvider = providerInput;
  const scopeKey = requestedBranchId || BUSINESS_SCOPE;

  const existing = await prisma.marketingIntegration.findUnique({
    where: {
      businessId_scopeKey_provider: {
        businessId: context.businessId,
        scopeKey,
        provider,
      },
    },
  });
  if (!existing || !existing.trackingId) {
    throw new ValidationError('احفظ معرّف التتبع أولاً قبل تشغيل الفحص.');
  }

  const meta = MARKETING_PROVIDER_META[provider];
  const check = validateMarketingIdentifier(provider, existing.trackingId, existing.brandId, existing.secondaryId);
  const now = new Date();

  if (!check.ok) {
    const failed = await prisma.marketingIntegration.update({
      where: { id: existing.id },
      data: {
        verificationStatus: 'FAILED',
        lastCheckedAt: now,
        verificationEvidence: { reason: check.errorEn, checkedAt: now.toISOString() },
      },
    });
    return { status: failed.verificationStatus, summary: check.errorAr };
  }

  if (provider === 'whatsapp_business') {
    const missing = (meta.requiresServerEnv ?? []).filter(
      (k) => !(process.env[k] && process.env[k]!.trim().length > 0),
    );
    if (missing.length > 0) {
      await prisma.marketingIntegration.update({
        where: { id: existing.id },
        data: {
          verificationStatus: 'CONFIGURED',
          lastCheckedAt: now,
          verificationEvidence: { mode: 'whatsapp_link_only', cloudApiReady: false, missingEnvVars: missing, checkedAt: now.toISOString() },
        },
      });
      return {
        status: 'CONFIGURED',
        summary: `رقم واتساب مضبوط للروابط المباشرة، لكن WhatsApp Cloud API يتطلب تهيئة المتغيرات: ${missing.join(', ')}`,
      };
    }
  }

  if (provider === 'gsc') {
    await prisma.marketingIntegration.update({
      where: { id: existing.id },
      data: {
        verificationStatus: existing.isEnabled ? 'VERIFIED' : 'CONFIGURED',
        verifiedAt: existing.isEnabled ? now : null,
        lastCheckedAt: now,
        verificationEvidence: {
          mode: 'meta_tag_emitted',
          metaTag: `<meta name="google-site-verification" content="${existing.trackingId}" />`,
          checkedAt: now.toISOString(),
        },
      },
    });
    return {
      status: existing.isEnabled ? 'VERIFIED' : 'CONFIGURED',
      summary: existing.isEnabled
        ? 'تم التحقق: وسم google-site-verification مفعّل ويُعرض في ترويسة المنيو العام.'
        : 'الوسم محفوظ؛ فعّل التكامل ليظهر في ترويسة المنيو.',
    };
  }

  const probeUrl =
    provider === 'clarity'
      ? `${meta.officialScriptUrl}${encodeURIComponent(existing.trackingId)}`
      : (existing.scriptUrl || meta.officialScriptUrl);

  let scriptReachable = false;
  let httpStatus: number | null = null;
  let probeError: string | null = null;

  if (probeUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(probeUrl, { method: 'HEAD', signal: controller.signal });
      clearTimeout(timeout);
      httpStatus = response.status;
      scriptReachable = response.status >= 200 && response.status < 400;
    } catch (err) {
      probeError = err instanceof Error ? err.message : 'Network unreachable';
    }
  }

  const nextStatus: VerificationStatus = existing.isEnabled && scriptReachable ? 'VERIFIED' : 'CONFIGURED';
  const summary = !existing.isEnabled
    ? 'التكامل معطّل حالياً؛ فعّله ثم أعد التحقق.'
    : scriptReachable
      ? `تم التحقق الفعلي: السكربت الرسمي (${probeUrl}) استجاب بالحالة HTTP ${httpStatus}.`
      : `الإعداد محفوظ وصحيح الصيغة، لكن تعذر الوصول المباشر للسكربت (${probeError ?? `HTTP ${httpStatus}`}).`;

  await prisma.marketingIntegration.update({
    where: { id: existing.id },
    data: {
      verificationStatus: nextStatus,
      verifiedAt: nextStatus === 'VERIFIED' ? now : existing.verifiedAt,
      lastCheckedAt: now,
      verificationEvidence: { probeUrl, scriptReachable, httpStatus, probeError, checkedAt: now.toISOString() },
    },
  });

  await recordAudit({
    userId: user.id,
    businessId: context.businessId,
    action: 'marketing.integration.verified',
    entity: 'MarketingIntegration',
    entityId: existing.id,
    metadata: { provider, status: nextStatus, scriptReachable, httpStatus },
  });

  return { status: nextStatus, summary };
}

export async function saveMarketingAdSpend(
  user: AuthenticatedUser,
  businessId: string,
  input: {
    branchId?: string | null;
    provider: string;
    campaignName: string;
    utmCampaign?: string | null;
    periodStart: string;
    periodEnd: string;
    spendMajor: string;
    notes?: string | null;
  },
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  const effectiveBranchId = input.branchId || null;

  const campaignName = input.campaignName.trim();
  if (!campaignName) throw new ValidationError('يرجى إدخال اسم الحملة الإعلانية.');

  const spendVal = Number.parseFloat(input.spendMajor);
  if (!Number.isFinite(spendVal) || spendVal < 0) {
    throw new ValidationError('مبلغ الإنفاق الإعلاني غير صالح.');
  }
  const spendMinor = Math.round(spendVal * 100);

  const periodStart = new Date(input.periodStart);
  const periodEnd = new Date(input.periodEnd);
  if (Number.isNaN(periodStart.getTime()) || Number.isNaN(periodEnd.getTime()) || periodEnd < periodStart) {
    throw new ValidationError('نطاق تاريخ الحملة غير صالح.');
  }

  const business = await prisma.business.findUnique({
    where: { id: context.businessId },
    select: { currency: true },
  });
  if (!business) throw new TenantAccessError();

  const row = await prisma.marketingAdSpend.create({
    data: {
      businessId: context.businessId,
      branchId: effectiveBranchId,
      provider: input.provider.trim() || 'other',
      campaignName,
      utmCampaign: (input.utmCampaign ?? '').trim() || null,
      periodStart,
      periodEnd,
      spendMinor,
      currency: business.currency,
      source: 'MANUAL_VERIFIED',
      notes: (input.notes ?? '').trim() || null,
    },
  });

  await recordAudit({
    userId: user.id,
    businessId: context.businessId,
    action: 'marketing.adspend.created',
    entity: 'MarketingAdSpend',
    entityId: row.id,
    metadata: { provider: row.provider, campaignName, spendMinor },
  });

  return row;
}

export async function deleteMarketingAdSpend(
  user: AuthenticatedUser,
  businessId: string,
  spendId: string,
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  const existing = await prisma.marketingAdSpend.findFirst({
    where: { id: spendId, businessId: context.businessId },
    select: { id: true },
  });
  if (!existing) throw new ValidationError('سجل الإنفاق غير موجود.');

  await prisma.marketingAdSpend.delete({ where: { id: existing.id } });
  await recordAudit({
    userId: user.id,
    businessId: context.businessId,
    action: 'marketing.adspend.deleted',
    entity: 'MarketingAdSpend',
    entityId: existing.id,
  });
}

export async function getRestaurantMarketingReport(
  user: AuthenticatedUser,
  businessId: string,
  options: { branchId?: string | null; windowDays?: number } = {},
) {
  const context = await requireTenantContext(user, businessId, 'VIEWER');
  const effectiveBranchId = options.branchId || null;
  const windowDays = Math.max(1, Math.min(365, options.windowDays ?? 30));
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  let branchKey: string | null = null;
  if (effectiveBranchId) {
    const branch = await prisma.branch.findFirst({
      where: { id: effectiveBranchId, businessId: context.businessId, deletedAt: null },
      select: { key: true },
    });
    branchKey = branch?.key ?? null;
  }

  const business = await prisma.business.findUnique({
    where: { id: context.businessId },
    select: { id: true, publicId: true, nameAr: true, nameEn: true, currency: true },
  });
  if (!business) throw new TenantAccessError();
  const nonFinancialMarketing = isNonFinancialMarketing(business.publicId);

  // Asad marketing must not read order or channel financial records.
  const [events, channelClicks, orders, adSpends, channelListings, integrations] = await Promise.all([
    prisma.analyticsEvent.findMany({
      where: {
        businessId: context.businessId,
        createdAt: { gte: since },
        ...(branchKey ? { branchKey } : {}),
      },
      select: {
        eventType: true,
        visitorHash: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true,
        referrerHost: true,
      },
    }),
    prisma.channelClickEvent.findMany({
      where: {
        businessId: context.businessId,
        createdAt: { gte: since },
        ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
      },
      select: {
        channel: true,
        utmSource: true,
        utmMedium: true,
        utmCampaign: true,
        visitorHash: true,
      },
    }),
    nonFinancialMarketing ? Promise.resolve([]) : prisma.customerOrder.findMany({
      where: {
        businessId: context.businessId,
        createdAt: { gte: since },
        ...(branchKey ? { branchKey } : {}),
      },
      select: {
        status: true,
        orderType: true,
        totalMinor: true,
        subtotalMinor: true,
      },
    }),
    prisma.marketingAdSpend.findMany({
      where: {
        businessId: context.businessId,
        periodEnd: { gte: since },
        ...(effectiveBranchId ? { branchId: effectiveBranchId } : {}),
      },
      select: { provider: true, campaignName: true, utmCampaign: true, spendMinor: true },
    }),
    nonFinancialMarketing ? Promise.resolve([]) : prisma.channelListing.findMany({
      where: { item: { businessId: context.businessId } },
      include: { item: { select: { costMinor: true } } },
    }),
    prisma.marketingIntegration.findMany({
      where: {
        businessId: context.businessId,
        scopeKey: effectiveBranchId ? { in: [BUSINESS_SCOPE, effectiveBranchId] } : BUSINESS_SCOPE,
      },
      select: { provider: true, isEnabled: true, verificationStatus: true, brandId: true, trackingId: true },
    }),
  ]);

  let menuVisits = 0;
  const uniqueVisitorsSet = new Set<string>();
  let productViews = 0;
  let whatsappClicks = 0;
  let phoneClicks = 0;
  let mapsClicks = 0;
  let qrCodeTraffic = 0;

  const trafficSources = new Map<string, number>();
  const utmCampaigns = new Map<
    string,
    { utmSource: string; utmMedium: string; utmCampaign: string; visits: number; deliveryClicks: number }
  >();

  for (const ev of events) {
    if (ev.eventType === 'profile_view' || ev.eventType === 'branch_view') {
      menuVisits += 1;
      if (ev.visitorHash) uniqueVisitorsSet.add(ev.visitorHash);

      const sourceLabel = ev.utmSource || ev.referrerHost || 'direct';
      trafficSources.set(sourceLabel, (trafficSources.get(sourceLabel) ?? 0) + 1);

      if (ev.utmCampaign || ev.utmSource) {
        const key = `${ev.utmSource ?? 'direct'}|${ev.utmMedium ?? 'none'}|${ev.utmCampaign ?? 'untagged'}`;
        const entry = utmCampaigns.get(key) ?? {
          utmSource: ev.utmSource ?? 'direct',
          utmMedium: ev.utmMedium ?? '—',
          utmCampaign: ev.utmCampaign ?? '—',
          visits: 0,
          deliveryClicks: 0,
        };
        entry.visits += 1;
        utmCampaigns.set(key, entry);
      }

      if (ev.utmSource?.toLowerCase() === 'qr') qrCodeTraffic += 1;
    } else if (ev.eventType === 'qr_scan') {
      qrCodeTraffic += 1;
    } else if (ev.eventType === 'item_view') {
      productViews += 1;
    } else if (ev.eventType === 'contact_whatsapp') {
      whatsappClicks += 1;
    } else if (ev.eventType === 'contact_phone') {
      phoneClicks += 1;
    } else if (ev.eventType === 'contact_maps' || ev.eventType === 'contact_map') {
      mapsClicks += 1;
    }
  }

  const deliveryClicksByChannel = new Map<string, number>();
  for (const click of channelClicks) {
    deliveryClicksByChannel.set(click.channel, (deliveryClicksByChannel.get(click.channel) ?? 0) + 1);
    if (click.channel === 'WhatsApp') whatsappClicks += 1;
    if (click.utmCampaign || click.utmSource) {
      const key = `${click.utmSource ?? 'direct'}|${click.utmMedium ?? 'none'}|${click.utmCampaign ?? 'untagged'}`;
      const entry = utmCampaigns.get(key) ?? {
        utmSource: click.utmSource ?? 'direct',
        utmMedium: click.utmMedium ?? '—',
        utmCampaign: click.utmCampaign ?? '—',
        visits: 0,
        deliveryClicks: 0,
      };
      entry.deliveryClicks += 1;
      utmCampaigns.set(key, entry);
    }
  }

  const confirmedOrders = orders.filter((o) => o.status !== 'CANCELLED');
  const cancelledOrdersCount = orders.filter((o) => o.status === 'CANCELLED').length;
  const actualRevenueMinor = confirmedOrders.reduce((s, o) => s + o.totalMinor, 0);
  const averageOrderValueMinor =
    confirmedOrders.length > 0 ? Math.round(actualRevenueMinor / confirmedOrders.length) : null;
  const conversionRatePct =
    menuVisits > 0 ? Math.round((confirmedOrders.length / menuVisits) * 10000) / 100 : null;

  const totalAdSpendMinor = adSpends.reduce((s, a) => s + a.spendMinor, 0);
  const roas = marketingReportRoas(business.publicId, actualRevenueMinor, totalAdSpendMinor);

  const channelUnitEconomicsMap = new Map<
    string,
    {
      channel: string;
      listedItems: number;
      avgCommissionPct: number;
      avgSettlementMinor: number;
      avgContributionMinor: number | null;
      outboundClicks: number;
      confirmedOrders: number;
      confirmedRevenueMinor: number;
    }
  >();

  for (const listing of channelListings) {
    const est = estimateChannelPricing({
      priceMinor: listing.priceMinor,
      discountMinor: listing.discountMinor,
      costMinor: listing.item.costMinor ?? 0,
      deliveryMinor: listing.deliveryMinor,
      fixedPaymentMinor: listing.fixedPaymentMinor,
      commissionRate: listing.commissionBps / 100,
      paymentRate: listing.paymentBps / 100,
      taxOnFeesRate: listing.feeTaxBps / 100,
    });
    if (!est) continue;

    const existing = channelUnitEconomicsMap.get(listing.channel) ?? {
      channel: listing.channel,
      listedItems: 0,
      avgCommissionPct: 0,
      avgSettlementMinor: 0,
      avgContributionMinor: null,
      outboundClicks: deliveryClicksByChannel.get(listing.channel) ?? 0,
      confirmedOrders: 0,
      confirmedRevenueMinor: 0,
    };

    const nextCount = existing.listedItems + 1;
    existing.avgCommissionPct =
      Math.round(((existing.avgCommissionPct * existing.listedItems + listing.commissionBps / 100) / nextCount) * 100) /
      100;
    existing.avgSettlementMinor = Math.round(
      (existing.avgSettlementMinor * existing.listedItems + est.settlementMinor) / nextCount,
    );
    if (listing.item.costMinor !== null) {
      existing.avgContributionMinor =
        existing.avgContributionMinor === null
          ? est.contributionMinor
          : Math.round((existing.avgContributionMinor * existing.listedItems + est.contributionMinor) / nextCount);
    }
    existing.listedItems = nextCount;
    channelUnitEconomicsMap.set(listing.channel, existing);
  }

  for (const [channel, clickCount] of deliveryClicksByChannel.entries()) {
    if (!channelUnitEconomicsMap.has(channel)) {
      channelUnitEconomicsMap.set(channel, {
        channel,
        listedItems: 0,
        avgCommissionPct: 0,
        avgSettlementMinor: 0,
        avgContributionMinor: null,
        outboundClicks: clickCount,
        confirmedOrders: 0,
        confirmedRevenueMinor: 0,
      });
    }
  }

  for (const order of confirmedOrders) {
    const ch = order.orderType === 'takeaway' ? 'Pickup' : order.orderType === 'delivery' ? 'Direct Delivery' : 'Website';
    const entry = channelUnitEconomicsMap.get(ch) ?? {
      channel: ch,
      listedItems: 0,
      avgCommissionPct: 0,
      avgSettlementMinor: 0,
      avgContributionMinor: null,
      outboundClicks: deliveryClicksByChannel.get(ch) ?? 0,
      confirmedOrders: 0,
      confirmedRevenueMinor: 0,
    };
    entry.confirmedOrders += 1;
    entry.confirmedRevenueMinor += order.totalMinor;
    channelUnitEconomicsMap.set(ch, entry);
  }

  return {
    business,
    windowDays,
    nonFinancialMarketing,
    metrics: {
      menuVisits,
      uniqueVisitors: uniqueVisitorsSet.size,
      productViews,
      deliveryPlatformClicks: channelClicks.length,
      whatsappClicks,
      phoneClicks,
      mapsClicks,
      qrCodeTraffic,
      confirmedOrders: confirmedOrders.length,
      cancelledOrders: cancelledOrdersCount,
      actualRevenueMinor,
      averageOrderValueMinor,
      conversionRatePct,
      totalAdSpendMinor,
      hasAdSpendData: adSpends.length > 0,
      roas,
    },
    trafficSources: Array.from(trafficSources.entries())
      .map(([source, visits]) => ({ source, visits }))
      .sort((a, b) => b.visits - a.visits)
      .slice(0, 15),
    utmCampaigns: Array.from(utmCampaigns.values())
      .sort((a, b) => b.visits + b.deliveryClicks - (a.visits + a.deliveryClicks))
      .slice(0, 20),
    channelEconomics: nonFinancialMarketing ? [] : Array.from(channelUnitEconomicsMap.values()).sort(
      (a, b) => b.confirmedRevenueMinor - a.confirmedRevenueMinor || b.outboundClicks - a.outboundClicks,
    ),
    integrationsSummary: {
      enabledCount: integrations.filter((i) => i.isEnabled).length,
      verifiedCount: integrations.filter((i) => i.verificationStatus === 'VERIFIED').length,
      providers: integrations,
    },
  };
}

export async function getCentralizedMarketingHub(user: AuthenticatedUser, windowDays = 30) {
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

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

  const businessIds = businesses.map((b) => b.id);
  const asadIds = businesses.filter((b) => isNonFinancialMarketing(b.publicId)).map((b) => b.id);
  const otherIds = businessIds.filter((id) => !asadIds.includes(id));
  if (businessIds.length === 0) {
    return {
      windowDays,
      totals: {
        businesses: 0,
        enabledTrackers: 0,
        verifiedTrackers: 0,
        menuVisits: 0,
        deliveryClicks: 0,
        whatsappClicks: 0,
        confirmedOrders: 0,
        actualRevenueMinor: 0,
        adSpendMinor: 0,
        roas: null as number | null,
      },
      rows: [],
    };
  }

  const [integrations, eventCounts, clickCounts, orders, adSpends] = await Promise.all([
    prisma.marketingIntegration.findMany({
      where: { businessId: { in: businessIds }, isEnabled: true },
      select: { businessId: true, provider: true, verificationStatus: true, brandId: true },
    }),
    prisma.analyticsEvent.groupBy({
      by: ['businessId', 'eventType'],
      where: { businessId: { in: businessIds }, createdAt: { gte: since } },
      _count: { id: true },
    }),
    prisma.channelClickEvent.groupBy({
      by: ['businessId'],
      where: { businessId: { in: businessIds }, createdAt: { gte: since } },
      _count: { id: true },
    }),
    otherIds.length === 0 ? Promise.resolve([]) : prisma.customerOrder.groupBy({
      by: ['businessId'],
      where: { createdAt: { gte: since }, businessId: { in: otherIds }, status: { not: 'CANCELLED' } },
      _count: { id: true },
      _sum: { totalMinor: true },
    }),
    prisma.marketingAdSpend.groupBy({
      by: ['businessId'],
      where: { businessId: { in: businessIds }, periodEnd: { gte: since } },
      _sum: { spendMinor: true },
    }),
  ]);

  const clicksMap = new Map(clickCounts.map((c) => [c.businessId, c._count.id]));
  const ordersMap = new Map(
    orders.map((o) => [o.businessId, { count: o._count.id, revenueMinor: o._sum.totalMinor ?? 0 }]),
  );
  const spendMap = new Map(adSpends.map((s) => [s.businessId, s._sum.spendMinor ?? 0]));

  const rows = businesses.map((b) => {
    const bizIntegrations = integrations.filter((i) => i.businessId === b.id);
    const bizEvents = eventCounts.filter((e) => e.businessId === b.id);
    const evCount = (t: string) => bizEvents.find((e) => e.eventType === t)?._count.id ?? 0;

    const menuVisits = evCount('profile_view') + evCount('branch_view');
    const productViews = evCount('item_view');
    const whatsappClicks = evCount('contact_whatsapp');
    const phoneClicks = evCount('contact_phone');
    const mapsClicks = evCount('contact_maps') + evCount('contact_map');
    const qrTraffic = evCount('qr_scan');
    const deliveryClicks = clicksMap.get(b.id) ?? 0;
    const ord = ordersMap.get(b.id) ?? { count: 0, revenueMinor: 0 };
    const adSpendMinor = spendMap.get(b.id) ?? 0;
    const roas = marketingReportRoas(b.publicId, ord.revenueMinor, adSpendMinor);

    return {
      businessId: b.id,
      publicId: b.publicId,
      nonFinancialMarketing: isNonFinancialMarketing(b.publicId),
      nameAr: b.nameAr,
      nameEn: b.nameEn,
      currency: b.currency,
      status: b.status,
      branchCount: b._count.branches,
      enabledProviders: bizIntegrations.map((i) => ({
        provider: i.provider,
        verificationStatus: i.verificationStatus,
      })),
      menuVisits,
      productViews,
      whatsappClicks,
      phoneClicks,
      mapsClicks,
      qrTraffic,
      deliveryClicks,
      confirmedOrders: ord.count,
      actualRevenueMinor: ord.revenueMinor,
      adSpendMinor,
      roas,
    };
  });

  const totalRevenue = rows.reduce((s, r) => s + r.actualRevenueMinor, 0);
  const totalSpend = rows.reduce((s, r) => s + r.adSpendMinor, 0);

  return {
    windowDays,
    totals: {
      businesses: rows.length,
      enabledTrackers: integrations.length,
      verifiedTrackers: integrations.filter((i) => i.verificationStatus === 'VERIFIED').length,
      menuVisits: rows.reduce((s, r) => s + r.menuVisits, 0),
      deliveryClicks: rows.reduce((s, r) => s + r.deliveryClicks, 0),
      whatsappClicks: rows.reduce((s, r) => s + r.whatsappClicks, 0),
      confirmedOrders: rows.reduce((s, r) => s + r.confirmedOrders, 0),
      actualRevenueMinor: totalRevenue,
      adSpendMinor: totalSpend,
      // Never combine Asad's ad spend and other restaurants' revenue into ROAS.
      roas: asadIds.length === 0 && totalSpend > 0 && totalRevenue > 0 ? Math.round((totalRevenue / totalSpend) * 100) / 100 : null,
    },
    rows,
  };
}
