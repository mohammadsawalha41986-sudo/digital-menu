import { notFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/server/auth/current-user';
import { requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import { getProfileForPreview, getPublicProfile } from '@/server/profile/repository';
import { renderProfile, type SearchParams } from '@/server/profile/render';
import { withPreviewTheme, withPreviewStorefront } from '@/server/profile/preview-theme';
import { prisma } from '@/server/db/client';
import { buildSnapshotFromPreset, parseVisualStudioSnapshot } from '@/server/admin/visual-studio';
import { isNorivaV5ThemeKey } from '@/design/noriva-v5-themes';
import { readStorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

export const dynamic = 'force-dynamic';

/**
 * The builder's preview surface.
 *
 * Renders the real profile through the real render path with staff-only preview
 * overrides (`?preset=`, `?draft=1`, `?v5Theme=`, `?previewTone=light|dark`) so
 * operators can inspect unpublished drafts and all 10 NORIVA V5 themes safely.
 */
export default async function BuilderPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { businessId } = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/admin/login?next=/admin/preview/${businessId}`);

  const context = await requireTenantContext(user, businessId, 'VIEWER').catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const resolved = await searchParams;
  const branchKey = typeof resolved.branch === 'string' ? resolved.branch : null;
  const menuKey = typeof resolved.menu === 'string' ? resolved.menu : null;

  if (resolved.published === '1') {
    const business = await prisma.business.findUnique({ where: { id: context.businessId }, select: { publicId: true } });
    const current = business && await getPublicProfile(business.publicId, { branchKey, menuKey });
    if (!current) notFound();
    return renderProfile(current, { lang: resolved.lang }, { preview: true });
  }

  const campaignKey = typeof resolved.campaign === 'string' && /^[a-zA-Z0-9_-]{1,96}$/.test(resolved.campaign)
    ? resolved.campaign : undefined;
  const profile = await getProfileForPreview(context.businessId, { branchKey, menuKey, campaignKey,
    studioLayers:resolved.sidePreview === '1' && resolved.studioLayers === '1',
  });
  if (!profile) notFound();

  const template = typeof resolved.template === 'string' ? resolved.template : null;
  const variant = typeof resolved.variant === 'string' ? resolved.variant : null;
  const themeKey = typeof resolved.theme === 'string' ? resolved.theme : null;
  const layoutKey = typeof resolved.layout === 'string' ? resolved.layout : null;
  const v5ThemeParam = typeof resolved.v5Theme === 'string' ? resolved.v5Theme : null;
  const wantDraft = resolved.draft === '1' || resolved.draft === 'true';
  const previewTone =
    resolved.previewTone === 'light' || resolved.previewTone === 'dark'
      ? resolved.previewTone
      : null;

  let previewProfile = withPreviewStorefront(
    withPreviewTheme(profile, themeKey, layoutKey),
    typeof resolved.preset === 'string' ? resolved.preset : null,
    typeof resolved.recommended === 'string' ? resolved.recommended : null,
  );

  // Staff-only Visual Studio Draft overlay (`?draft=1`): NEVER visible on `/m/*`.
  if (wantDraft) {
    const bt = await prisma.brandTheme.findUnique({
      where: { businessId: context.businessId },
      select: { draftTheme: true },
    });
    if (bt?.draftTheme) {
      const baseSnap = {
        colorPrimary: previewProfile.brand.colorPrimary,
        colorSecondary: previewProfile.brand.colorSecondary,
        colorAccent: previewProfile.brand.colorAccent,
        colorBackground: previewProfile.brand.colorBackground,
        colorSurface: previewProfile.brand.colorSurface,
        colorText: previewProfile.brand.colorText,
        colorMuted: previewProfile.brand.colorMuted,
        colorBorder: previewProfile.brand.colorBorder,
        menuPage: previewProfile.brand.menuPage ?? null,
        menuCard: previewProfile.brand.menuCard ?? null,
        menuPrice: previewProfile.brand.menuPrice ?? null,
        menuSale: previewProfile.brand.menuSale ?? null,
        fontHeading: previewProfile.brand.fontHeading,
        fontBody: previewProfile.brand.fontBody,
        radiusScale: previewProfile.brand.radiusScale,
        textScale: previewProfile.brand.textScale ?? 'md',
        spacing: previewProfile.brand.spacing ?? 'regular',
        imageShape: previewProfile.brand.imageShape ?? 'landscape',
        variantKey: (['a', 'b', 'c'].includes(previewProfile.variantKey)
          ? previewProfile.variantKey
          : 'a') as 'a' | 'b' | 'c',
        storefrontConfig: readStorefrontConfig(previewProfile.brand.storefrontConfig),
      };
      const draft = parseVisualStudioSnapshot(bt.draftTheme, baseSnap);
      previewProfile = {
        ...previewProfile,
        variantKey: draft.variantKey,
        brand: {
          ...previewProfile.brand,
          ...draft,
        },
      };
    }
  }

  // Response-only preview of any of the 10 NORIVA V5 themes (`?v5Theme=`).
  if (v5ThemeParam && isNorivaV5ThemeKey(v5ThemeParam)) {
    const snap = buildSnapshotFromPreset(
      v5ThemeParam,
      readStorefrontConfig(previewProfile.brand.storefrontConfig),
    );
    previewProfile = {
      ...previewProfile,
      variantKey: snap.variantKey,
      brand: {
        ...previewProfile.brand,
        ...snap,
      },
    };
  }

  if (previewTone) {
    previewProfile = {
      ...previewProfile,
      brand: {
        ...previewProfile.brand,
        menuPage: previewTone === 'light' ? '#F8F9FB' : '#0D0D10',
        menuCard: previewTone === 'light' ? '#FFFFFF' : '#18181D',
        colorText: previewTone === 'light' ? '#0F172A' : '#F8FAFC',
      },
    };
  }

  if (campaignKey && previewProfile.offers.some(offer => offer.key === campaignKey)) {
    previewProfile = { ...previewProfile, brand: { ...previewProfile.brand, storefrontConfig: {
      ...readStorefrontConfig(previewProfile.brand.storefrontConfig),
      offerPopupEnabled: true, popupOfferKey: campaignKey,
    } } };
  }
  return renderProfile(
    template || variant
      ? {
          ...previewProfile,
          templateKey: template ?? previewProfile.templateKey,
          variantKey: variant ?? previewProfile.variantKey,
        }
      : previewProfile,
    resolved,
    { preview: true },
  );
}
