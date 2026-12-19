import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db/client';
import type { AuthenticatedUser } from '@/server/tenancy/context';
import { TenantAccessError } from '@/server/tenancy/context';
import {
  getVisualStudioWorkspace,
  publishVisualStudioDraft,
  restoreBrandThemeVersion,
  saveVisualStudioDraft,
} from '@/server/admin/visual-studio';
import { getPublicProfile, getProfileForPreview } from '@/server/profile/repository';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';
import { saveBranchChannelConfig } from '@/server/channels/platforms';
import { generatePublicId } from '@/lib/public-id';

describe('NORIVA V5 Visual Studio — Draft, Publish, Version History, Rollback & Tenant Isolation', () => {
  let ownerA: AuthenticatedUser;
  let ownerB: AuthenticatedUser;
  let bizAId: string | undefined;
  let bizAPublicId: string;
  let bizBId: string | undefined;
  const suffix = Date.now().toString(36).slice(-4).toUpperCase();

  beforeAll(async () => {
    const [uA, uB] = await Promise.all([
      prisma.user.create({
        data: {
          email: `v5-owner-a-${suffix.toLowerCase()}@noriva.test`,
          passwordHash: 'test-hash',
          role: 'STAFF',
          name: 'Owner A',
        },
      }),
      prisma.user.create({
        data: {
          email: `v5-owner-b-${suffix.toLowerCase()}@noriva.test`,
          passwordHash: 'test-hash',
          role: 'STAFF',
          name: 'Owner B',
        },
      }),
    ]);
    ownerA = { id: uA.id, role: 'STAFF' };
    ownerB = { id: uB.id, role: 'STAFF' };

    bizAPublicId = generatePublicId();
    const bizBPublicId = generatePublicId();
    const [bA, bB] = await Promise.all([
      prisma.business.create({
        data: {
          publicId: bizAPublicId,
          slug: `v5-alshalla-${suffix.toLowerCase()}`,
          nameAr: 'بخاري الشلة السحابي',
          nameEn: 'Al Shalla Cloud Kitchen',
          type: 'RESTAURANT',
          status: 'ACTIVE',
          currency: 'SAR',
          brandTheme: { create: {} },
          memberships: { create: { userId: uA.id, role: 'OWNER' } },
        },
      }),
      prisma.business.create({
        data: {
          publicId: bizBPublicId,
          slug: `v5-other-${suffix.toLowerCase()}`,
          nameAr: 'مطعم آخر معزول',
          nameEn: 'Isolated Brand',
          type: 'RESTAURANT',
          status: 'ACTIVE',
          currency: 'SAR',
          brandTheme: { create: {} },
          memberships: { create: { userId: uB.id, role: 'OWNER' } },
        },
      }),
    ]);
    bizAId = bA.id;
    bizBId = bB.id;
  });

  afterAll(async () => {
    const bizIds = [bizAId, bizBId].filter((id): id is string => Boolean(id));
    if (bizIds.length > 0) await prisma.business.deleteMany({ where: { id: { in: bizIds } } });
    const userIds = [ownerA?.id, ownerB?.id].filter((id): id is string => Boolean(id));
    if (userIds.length > 0) await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it('simulates a disabled campaign only in the staff preview, never in the public profile', async () => {
    await prisma.offer.create({ data: { businessId: bizAId!, key: 'preview-only', titleAr: 'مسودة عرض', isActive: false, endsAt: new Date(0) } });
    expect((await getPublicProfile(bizAPublicId))?.offers).toHaveLength(0);
    expect((await getProfileForPreview(bizAId!))?.offers).toHaveLength(0);
    expect((await getProfileForPreview(bizAId!, { campaignKey: 'preview-only' }))?.offers.map(o => o.key)).toEqual(['preview-only']);
    expect((await getProfileForPreview(bizBId!, { campaignKey: 'preview-only' }))?.offers).toHaveLength(0);
  });

  it('keeps unpublished drafts invisible on the public menu until published, then supports instant rollback and enforces tenant isolation', async () => {
    const targetBizId = bizAId!;
    // 1. Save a draft with cloud-kitchen-express preset
    await saveVisualStudioDraft(ownerA, targetBizId, { presetKey: 'cloud-kitchen-express' });

    await saveVisualStudioDraft(ownerA, targetBizId, {
      storefrontConfig: { ...readStorefrontConfig(null), themePreset: 'cloud-kitchen-express',
        cloudKitchenMode: true, offerPopupEnabled: true, popupOfferKey: 'family', promotionBannersEnabled: true,
        promotionBannerAfter: { family: 'mains' } },
    });
    const wsAfterDraft = await getVisualStudioWorkspace(ownerA, targetBizId);
    expect(wsAfterDraft.hasDraft).toBe(true);
    expect(wsAfterDraft.draft?.storefrontConfig.themePreset).toBe('cloud-kitchen-express');
    expect(wsAfterDraft.live.storefrontConfig.themePreset).toBe('classic');
    expect(wsAfterDraft.draft?.storefrontConfig.offerPopupEnabled).toBe(true);
    expect(wsAfterDraft.live.storefrontConfig.offerPopupEnabled).toBe(false);

    // Public profile MUST still be untouched ('classic') while only saved as draft!
    const publicBeforePublish = await getPublicProfile(bizAPublicId);
    expect(readStorefrontConfig(publicBeforePublish?.brand.storefrontConfig).themePreset).toBe('classic');

    // 2. Publish draft -> creates baseline v1 + published v2
    const pub = await publishVisualStudioDraft(ownerA, targetBizId, 'Cloud Kitchen Launch');
    expect(pub.versionNumber).toBe(2);

    const publicAfterPublish = await getPublicProfile(bizAPublicId);
    const liveCfg = readStorefrontConfig(publicAfterPublish?.brand.storefrontConfig);
    expect(liveCfg.themePreset).toBe('cloud-kitchen-express');
    expect(liveCfg.cloudKitchenMode).toBe(true);
    expect(liveCfg.offerPopupEnabled).toBe(true);
    expect(liveCfg.promotionBannerAfter).toEqual({ family: 'mains' });

    // 3. Configure a real HungerStation link -> exposed on PublicProfile via tracked /go URL only
    const chForm = new FormData();
    chForm.set('channel', 'HungerStation');
    chForm.set('isEnabled', 'on');
    chForm.set('showOnStorefront', 'on');
    chForm.set('orderingUrl', 'https://hungerstation.com/sa-en/restaurant/al-shalla');
    chForm.set('commissionRate', '22');
    await saveBranchChannelConfig(ownerA, targetBizId, chForm);
    const publicWithChannels = await getPublicProfile(bizAPublicId);
    expect(publicWithChannels?.deliveryChannels?.length).toBe(1);
    expect(publicWithChannels?.deliveryChannels?.[0]?.trackedUrl).toBe(`/go/${bizAPublicId}/hungerstation`);
    expect(JSON.stringify(publicWithChannels?.deliveryChannels)).not.toContain('commission');

    // 4. Cross-tenant isolation: ownerB cannot read, draft, publish, or restore bizA
    await expect(getVisualStudioWorkspace(ownerB, targetBizId)).rejects.toBeInstanceOf(TenantAccessError);
    await expect(saveVisualStudioDraft(ownerB, targetBizId, { presetKey: 'cinematic-dark' })).rejects.toBeInstanceOf(TenantAccessError);

    // 5. Rollback to v1 baseline restores original 'classic' preset as v3
    const wsBeforeRestore = await getVisualStudioWorkspace(ownerA, targetBizId);
    const v1 = wsBeforeRestore.versions.find((v) => v.versionNumber === 1);
    expect(v1).toBeTruthy();

    const restored = await restoreBrandThemeVersion(ownerA, targetBizId, v1!.id);
    expect(restored.versionNumber).toBe(3);
    expect(restored.restored.storefrontConfig.themePreset).toBe('classic');

    const publicAfterRestore = await getPublicProfile(bizAPublicId);
    expect(readStorefrontConfig(publicAfterRestore?.brand.storefrontConfig).themePreset).toBe('classic');
    expect(readStorefrontConfig(publicAfterRestore?.brand.storefrontConfig).offerPopupEnabled).toBe(false);
  });
});
