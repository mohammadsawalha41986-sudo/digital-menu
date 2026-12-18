import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db/client';
import { TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { ValidationError } from '@/server/admin/business-service';
import { generatePublicId } from '@/lib/public-id';
import { ASAD_METRICOOL_DEFAULTS } from '@/lib/marketing-integrations';
import {
  getCentralizedDeliveryPlatformsDashboard,
  getDeliveryPlatformsWorkspace,
  resolveAndTrackPublicChannelClick,
  saveBranchChannelConfig,
  saveBranchChannelItemOverride,
  triggerChannelSyncOperation,
} from '@/server/channels/platforms';
import {
  getCentralizedMarketingHub,
  getRestaurantMarketingReport,
  saveMarketingAdSpend,
  saveMarketingIntegration,
} from '@/server/marketing/integrations';
import { getPublicProfile } from '@/server/profile/repository';

const RUN_ID = `glob_${Date.now().toString(36)}`;
const PUB_A = generatePublicId();
const PUB_B = generatePublicId();

let ownerA: AuthenticatedUser;
let ownerB: AuthenticatedUser;
let bizAId: string;
let bizBId: string;
let branchA1Id: string;
let itemAId: string;

describe('Global NORIVA Marketing Integrations & Delivery Platforms (Multi-Restaurant & Branch Isolation)', () => {
  beforeAll(async () => {
    const [uA, uB] = await Promise.all([
      prisma.user.create({ data: { email: `${RUN_ID}-a@test.local`, name: 'Chickens Bar Owner', role: 'STAFF' } }),
      prisma.user.create({ data: { email: `${RUN_ID}-b@test.local`, name: 'Al Shalla Owner', role: 'STAFF' } }),
    ]);
    ownerA = { id: uA.id, role: 'STAFF' };
    ownerB = { id: uB.id, role: 'STAFF' };

    const [bizA, bizB] = await Promise.all([
      prisma.business.create({
        data: {
          slug: `${RUN_ID}-chickens-bar`,
          publicId: PUB_A,
          status: 'ACTIVE',
          type: 'RESTAURANT',
          templateKey: 'street-food',
          nameAr: 'تشيكنز بار',
          nameEn: 'Chickens Bar',
          currency: 'SAR',
          whatsapp: '+966500001111',
        },
      }),
      prisma.business.create({
        data: {
          slug: `${RUN_ID}-al-shalla`,
          publicId: PUB_B,
          status: 'ACTIVE',
          type: 'RESTAURANT',
          templateKey: 'street-food',
          nameAr: 'مطبخ الشلة السحابي',
          nameEn: 'Al Shalla Cloud Kitchen',
          currency: 'SAR',
        },
      }),
    ]);
    bizAId = bizA.id;
    bizBId = bizB.id;

    await prisma.businessMembership.createMany({
      data: [
        { userId: uA.id, businessId: bizAId, role: 'OWNER' },
        { userId: uB.id, businessId: bizBId, role: 'OWNER' },
      ],
    });

    const brA1 = await prisma.branch.create({
      data: { businessId: bizAId, key: 'olaya', nameAr: 'فرع العليا', nameEn: 'Olaya Branch' },
    });
    branchA1Id = brA1.id;

    const menuA = await prisma.menu.create({
      data: { businessId: bizAId, key: 'main', status: 'ACTIVE', titleAr: 'القائمة', titleEn: 'Menu' },
    });
    const verA = await prisma.menuVersion.create({
      data: { menuId: menuA.id, version: 1, publishedAt: new Date() },
    });
    await prisma.menu.update({ where: { id: menuA.id }, data: { currentVersionId: verA.id } });
    const catA = await prisma.menuCategory.create({
      data: { businessId: bizAId, menuId: menuA.id, key: 'mains', nameAr: 'الأطباق الرئيسية', nameEn: 'Mains' },
    });
    const itemA = await prisma.menuItem.create({
      data: {
        businessId: bizAId,
        categoryId: catA.id,
        itemCode: 'CB-01',
        nameAr: 'برجر دجاج مقرمش',
        nameEn: 'Crispy Chicken Burger',
        priceMinor: 3200,
        costMinor: 1100,
        currency: 'SAR',
      },
    });
    itemAId = itemA.id;

    // Confirmed direct order for Restaurant A so ROAS & revenue separation can be verified
    await prisma.customerOrder.create({
      data: {
        businessId: bizAId,
        branchKey: 'olaya',
        status: 'CONFIRMED',
        orderType: 'delivery',
        currency: 'SAR',
        subtotalMinor: 6400,
        deliveryFeeMinor: 1000,
        totalMinor: 7400,
        itemCount: 2,
      },
    });
  });

  afterAll(async () => {
    const bizIds = [bizAId, bizBId].filter(Boolean);
    if (bizIds.length > 0) await prisma.business.deleteMany({ where: { id: { in: bizIds } } });
    const userIds = [ownerA?.id, ownerB?.id].filter(Boolean) as string[];
    if (userIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it('rejects all Metricool activation and enforces strict tenant isolation for all marketing providers', async () => {
    // Reject accidental reuse of Asad's Metricool hash on Chickens Bar
    await expect(
      saveMarketingIntegration(ownerA, bizAId, {
        provider: 'metricool',
        isEnabled: true,
        brandId: '9999999',
        trackingId: ASAD_METRICOOL_DEFAULTS.trackingHash,
      }),
    ).rejects.toThrow(ValidationError);

    await expect(saveMarketingIntegration(ownerA, bizAId, {
      provider: 'metricool', isEnabled: true, trackingId: 'abcdef0123456789abcdef0123456789',
    })).rejects.toThrow(ValidationError);
    // Simulate a historical enabled row: it must not reach the public profile.
    await prisma.marketingIntegration.create({ data: {
      businessId: bizAId, scopeKey: '__business__', provider: 'metricool', isEnabled: true,
      trackingId: 'abcdef0123456789abcdef0123456789',
    }});
    await saveMarketingIntegration(ownerA, bizAId, {
      provider: 'ga4',
      isEnabled: true,
      trackingId: 'G-CHICKENS99',
      consentRequired: true,
    });
    await saveMarketingIntegration(ownerA, bizAId, {
      provider: 'gsc',
      isEnabled: true,
      trackingId: 'chickens_bar_gsc_token_2026',
    });

    // Cross-tenant isolation: Al Shalla owner cannot mutate Chickens Bar integrations
    await expect(
      saveMarketingIntegration(ownerB, bizAId, {
        provider: 'meta_pixel',
        isEnabled: true,
        trackingId: '123456789012345',
      }),
    ).rejects.toBeInstanceOf(TenantAccessError);

    // Public profile isolation: Chickens Bar gets ONLY its own trackers; Al Shalla gets NONE
    const [profileA, profileB] = await Promise.all([
      getPublicProfile(PUB_A),
      getPublicProfile(PUB_B),
    ]);
    expect(profileA?.marketingTrackers?.map((t) => t.provider)).toEqual(expect.arrayContaining(['ga4', 'gsc']));
    expect(profileA?.marketingTrackers?.map((t) => t.provider)).not.toContain('metricool');
    expect(profileA?.googleSiteVerification).toBe('chickens_bar_gsc_token_2026');
    expect(profileB?.marketingTrackers).toBeUndefined();
    expect(profileB?.googleSiteVerification).toBeUndefined();

    // Centralized Marketing Hub respects user's tenant boundary
    const hubB = await getCentralizedMarketingHub(ownerB, 30);
    expect(hubB.rows.map((r) => r.businessId)).toEqual([bizBId]);
  });

  it('supports all 14 + Custom Delivery Platforms, per-branch pricing reusing BranchChannelListing, click/order separation, honest API sync, and non-financial marketing', async () => {
    // Configure HungerStation + a Custom Delivery Platform (Shgardi) on Chickens Bar
    const hsFd = new FormData();
    hsFd.set('channel', 'HungerStation');
    hsFd.set('isEnabled', 'true');
    hsFd.set('showOnStorefront', 'true');
    hsFd.set('orderingUrl', 'https://hungerstation.com/sa-ar/restaurant/chickens-bar');
    hsFd.set('commission', '22');
    hsFd.set('feeTax', '15');
    await saveBranchChannelConfig(ownerA, bizAId, hsFd);

    const customFd = new FormData();
    customFd.set('channel', 'Shgardi');
    customFd.set('isCustomPlatform', 'true');
    customFd.set('displayNameAr', 'شقردي');
    customFd.set('displayNameEn', 'Shgardi');
    customFd.set('isEnabled', 'true');
    customFd.set('showOnStorefront', 'true');
    customFd.set('orderingUrl', 'https://shgardi.app/chickens-bar');
    customFd.set('commission', '18');
    customFd.set('feeTax', '15');
    await saveBranchChannelConfig(ownerA, bizAId, customFd);

    // Per-branch channel price override must NOT mutate base MenuItem.priceMinor (3200)
    await saveBranchChannelItemOverride(ownerA, bizAId, {
      branchId: branchA1Id,
      itemId: itemAId,
      channel: 'HungerStation',
      price: '39',
      discount: '0',
      available: true,
    });
    const baseItem = await prisma.menuItem.findUniqueOrThrow({ where: { id: itemAId }, select: { priceMinor: true } });
    expect(baseItem.priceMinor).toBe(3200);

    // Verify 7-stage connectivity matrix and Custom Platform presence
    const ws = await getDeliveryPlatformsWorkspace(ownerA, bizAId);
    expect(ws.platforms.length).toBe(15); // 14 built-in + 1 custom (Shgardi)
    const shgardi = ws.platforms.find((p) => p.channel === 'Shgardi');
    expect(shgardi?.isCustomPlatform).toBe(true);
    expect(shgardi?.connectivityStages.externalLinkConnected).toBe(true);
    expect(shgardi?.connectivityStages.outboundClickTrackingEnabled).toBe(true);
    expect(shgardi?.connectivityStages.apiConnectionVerified).toBe(false);

    // Tracked outbound redirects record clicks without creating fake orders
    const hsClick = await resolveAndTrackPublicChannelClick({
      publicId: PUB_A,
      channelParam: 'hungerstation',
      utmSource: 'qr',
      utmCampaign: 'cb_launch',
      headers: new Headers({ 'user-agent': 'Mozilla/5.0' }),
    });
    expect(hsClick?.destinationUrl).toContain('hungerstation.com/sa-ar/restaurant/chickens-bar');
    expect(hsClick?.destinationUrl).toContain('utm_campaign=cb_launch');

    const customClick = await resolveAndTrackPublicChannelClick({
      publicId: PUB_A,
      channelParam: 'shgardi',
      utmSource: 'menu',
      utmCampaign: 'cb_custom',
      headers: new Headers({ 'user-agent': 'Mozilla/5.0' }),
    });
    expect(customClick?.destinationUrl).toContain('shgardi.app/chickens-bar');

    // Honest API sync: external partner without env creds -> BLOCKED_NO_CREDENTIALS; native Website -> SUCCEEDED
    const blockedSync = await triggerChannelSyncOperation(ownerA, bizAId, {
      channel: 'Deliverect',
      operation: 'MENU_SYNC',
    });
    expect(blockedSync.status).toBe('BLOCKED_NO_CREDENTIALS');

    const nativeSync = await triggerChannelSyncOperation(ownerA, bizAId, {
      channel: 'Website',
      operation: 'MENU_SYNC',
    });
    expect(nativeSync.status).toBe('SUCCEEDED');
    expect(nativeSync.recordsCount).toBe(1);

    // Centralized Delivery Platforms Dashboard isolation
    const dpHubA = await getCentralizedDeliveryPlatformsDashboard(ownerA);
    expect(dpHubA.rows.map((r) => r.businessId)).toEqual([bizAId]);
    expect(dpHubA.totals.outboundClicks30d).toBe(2);
    expect(dpHubA.totals.confirmedOrders30d).toBe(1);

    // Marketing excludes order data even after recording internal ad spend
    const rptBefore = await getRestaurantMarketingReport(ownerA, bizAId, { windowDays: 30 });
    expect(rptBefore.metrics.hasAdSpendData).toBe(false);
    expect(rptBefore.metrics.roas).toBeNull();
    expect(rptBefore.metrics.deliveryPlatformClicks).toBe(2);
    expect(rptBefore.metrics.confirmedOrders).toBe(0);
    expect(rptBefore.metrics.actualRevenueMinor).toBe(0);

    const today = new Date().toISOString().slice(0, 10);
    await saveMarketingAdSpend(ownerA, bizAId, {
      provider: 'meta_pixel',
      campaignName: 'Chickens Bar Opening',
      utmCampaign: 'cb_launch',
      periodStart: today,
      periodEnd: today,
      spendMajor: '20',
    });
    const rptAfter = await getRestaurantMarketingReport(ownerA, bizAId, { windowDays: 30 });
    expect(rptAfter.metrics.hasAdSpendData).toBe(true);
    expect(rptAfter.metrics.totalAdSpendMinor).toBe(2000);
    expect(rptAfter.metrics.roas).toBeNull();
    expect(rptAfter.metrics.actualRevenueMinor).toBe(0);
  });
});
