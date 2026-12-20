import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db/client';
import { requireTenantContext, type AuthenticatedUser } from '@/server/tenancy/context';
import {
  getNorivaV5Theme,
  isNorivaV5ThemeKey,
  type NorivaV5ThemeKey,
} from '@/design/noriva-v5-themes';
import {
  readStorefrontConfig,
  type StorefrontConfig,
} from '@/templates/street-food/sabah/storefront-config';

export interface VisualStudioSnapshot {
  colorPrimary: string;
  colorSecondary: string;
  colorAccent: string;
  colorBackground: string;
  colorSurface: string;
  colorText: string;
  colorMuted: string;
  colorBorder: string;
  menuPage: string | null;
  menuCard: string | null;
  menuPrice: string | null;
  menuSale: string | null;
  fontHeading: string;
  fontBody: string;
  radiusScale: string;
  textScale: string;
  spacing: string;
  imageShape: string;
  variantKey: 'a' | 'b' | 'c';
  storefrontConfig: StorefrontConfig;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function safeHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_RE.test(value.trim()) ? value.trim() : fallback;
}

function safeNullableHex(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  return HEX_RE.test(value.trim()) ? value.trim() : null;
}

function safeChoice<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function buildSnapshotFromPreset(
  presetKey: NorivaV5ThemeKey,
  baseConfig?: Partial<StorefrontConfig>,
): VisualStudioSnapshot {
  const preset = getNorivaV5Theme(presetKey)!;
  return {
    colorPrimary: preset.colors.colorPrimary,
    colorSecondary: preset.colors.colorSecondary,
    colorAccent: preset.colors.colorAccent,
    colorBackground: preset.colors.colorBackground,
    colorSurface: preset.colors.colorSurface,
    colorText: preset.colors.colorText,
    colorMuted: preset.colors.colorMuted,
    colorBorder: preset.colors.colorBorder,
    menuPage: preset.colors.menuPage,
    menuCard: preset.colors.menuCard,
    menuPrice: preset.colors.menuPrice,
    menuSale: preset.colors.menuSale,
    fontHeading: preset.typography.fontHeading,
    fontBody: preset.typography.fontBody,
    radiusScale: preset.layout.radiusScale,
    textScale: preset.typography.textScale,
    spacing: preset.typography.spacing,
    imageShape: preset.layout.imageShape,
    variantKey: preset.layout.defaultVariant,
    storefrontConfig: readStorefrontConfig({
      ...baseConfig,
      themePreset: preset.key,
      categoryStyle: preset.layout.categoryStyle,
      cardStyle: preset.layout.cardStyle,
      buttonStyle: preset.layout.buttonStyle,
      cloudKitchenMode: preset.layout.cloudKitchenMode,
      mobileNavigation: true,
    }),
  };
}

export function parseVisualStudioSnapshot(
  raw: unknown,
  fallback: VisualStudioSnapshot,
): VisualStudioSnapshot {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback;
  const obj = raw as Record<string, unknown>;
  return {
    colorPrimary: safeHex(obj.colorPrimary, fallback.colorPrimary),
    colorSecondary: safeHex(obj.colorSecondary, fallback.colorSecondary),
    colorAccent: safeHex(obj.colorAccent, fallback.colorAccent),
    colorBackground: safeHex(obj.colorBackground, fallback.colorBackground),
    colorSurface: safeHex(obj.colorSurface, fallback.colorSurface),
    colorText: safeHex(obj.colorText, fallback.colorText),
    colorMuted: safeHex(obj.colorMuted, fallback.colorMuted),
    colorBorder: safeHex(obj.colorBorder, fallback.colorBorder),
    menuPage: obj.menuPage === null ? null : safeNullableHex(obj.menuPage) ?? fallback.menuPage,
    menuCard: obj.menuCard === null ? null : safeNullableHex(obj.menuCard) ?? fallback.menuCard,
    menuPrice: obj.menuPrice === null ? null : safeNullableHex(obj.menuPrice) ?? fallback.menuPrice,
    menuSale: obj.menuSale === null ? null : safeNullableHex(obj.menuSale) ?? fallback.menuSale,
    fontHeading:
      typeof obj.fontHeading === 'string' && obj.fontHeading.trim()
        ? obj.fontHeading.trim().slice(0, 40)
        : fallback.fontHeading,
    fontBody:
      typeof obj.fontBody === 'string' && obj.fontBody.trim()
        ? obj.fontBody.trim().slice(0, 40)
        : fallback.fontBody,
    radiusScale: safeChoice(obj.radiusScale, ['none', 'sm', 'md', 'lg'] as const, fallback.radiusScale as 'none' | 'sm' | 'md' | 'lg'),
    textScale: safeChoice(obj.textScale, ['sm', 'md', 'lg'] as const, fallback.textScale as 'sm' | 'md' | 'lg'),
    spacing: safeChoice(obj.spacing, ['compact', 'regular', 'airy'] as const, fallback.spacing as 'compact' | 'regular' | 'airy'),
    imageShape: safeChoice(obj.imageShape, ['landscape', 'square', 'portrait'] as const, fallback.imageShape as 'landscape' | 'square' | 'portrait'),
    variantKey: safeChoice(obj.variantKey, ['a', 'b', 'c'] as const, fallback.variantKey),
    storefrontConfig: readStorefrontConfig(obj.storefrontConfig ?? fallback.storefrontConfig),
  };
}

function snapshotFromBusiness(business: {
  variantKey: string;
  brandTheme: {
    colorPrimary: string;
    colorSecondary: string;
    colorAccent: string;
    colorBackground: string;
    colorSurface: string;
    colorText: string;
    colorMuted: string;
    colorBorder: string;
    menuPage: string | null;
    menuCard: string | null;
    menuPrice: string | null;
    menuSale: string | null;
    fontHeading: string;
    fontBody: string;
    radiusScale: string;
    textScale: string;
    spacing: string;
    imageShape: string;
    storefrontConfig: unknown;
  } | null;
}): VisualStudioSnapshot {
  const b = business.brandTheme;
  return {
    colorPrimary: b?.colorPrimary ?? '#0B203D',
    colorSecondary: b?.colorSecondary ?? '#174575',
    colorAccent: b?.colorAccent ?? '#D9A438',
    colorBackground: b?.colorBackground ?? '#FBF9F5',
    colorSurface: b?.colorSurface ?? '#FFFFFF',
    colorText: b?.colorText ?? '#16181A',
    colorMuted: b?.colorMuted ?? '#6B7280',
    colorBorder: b?.colorBorder ?? '#E5E1D8',
    menuPage: b?.menuPage ?? null,
    menuCard: b?.menuCard ?? null,
    menuPrice: b?.menuPrice ?? null,
    menuSale: b?.menuSale ?? null,
    fontHeading: b?.fontHeading ?? 'cairo',
    fontBody: b?.fontBody ?? 'tajawal',
    radiusScale: b?.radiusScale ?? 'md',
    textScale: b?.textScale ?? 'md',
    spacing: b?.spacing ?? 'regular',
    imageShape: b?.imageShape ?? 'landscape',
    variantKey: safeChoice(business.variantKey, ['a', 'b', 'c'] as const, 'a'),
    storefrontConfig: readStorefrontConfig(b?.storefrontConfig),
  };
}

export async function getVisualStudioWorkspace(user: AuthenticatedUser, businessId: string) {
  const scope = await requireTenantContext(user, businessId, 'VIEWER');
  const [business, versions] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: scope.businessId },
      select: {
        id: true,
        publicId: true,
        nameAr: true,
        nameEn: true,
        variantKey: true,
        brandTheme: true,
      },
    }),
    prisma.brandThemeVersion.findMany({
      where: { businessId: scope.businessId },
      orderBy: { versionNumber: 'desc' },
      take: 20,
      select: {
        id: true,
        versionNumber: true,
        label: true,
        createdAt: true,
        snapshot: true,
      },
    }),
  ]);

  const live = snapshotFromBusiness(business);
  const hasDraft = Boolean(business.brandTheme?.draftTheme);
  const draft = hasDraft
    ? parseVisualStudioSnapshot(business.brandTheme?.draftTheme, live)
    : null;

  return {
    business: {
      id: business.id,
      publicId: business.publicId,
      nameAr: business.nameAr,
      nameEn: business.nameEn,
    },
    live,
    draft,
    hasDraft,
    draftUpdatedAt: business.brandTheme?.draftUpdatedAt?.toISOString() ?? null,
    publishedVersion: business.brandTheme?.publishedVersion ?? 1,
    versions: versions.map((v) => {
      const snap = parseVisualStudioSnapshot(v.snapshot, live);
      return {
        id: v.id,
        versionNumber: v.versionNumber,
        label: v.label,
        themePreset: snap.storefrontConfig.themePreset,
        createdAt: v.createdAt.toISOString(),
      };
    }),
  };
}

/**
 * Saves unpublished Visual Studio changes strictly to `brand_themes.draftTheme`.
 * Public customers NEVER see draft changes until explicitly published.
 */
export async function saveVisualStudioDraft(
  user: AuthenticatedUser,
  businessId: string,
  input: Partial<VisualStudioSnapshot> & { presetKey?: string },
) {
  const scope = await requireTenantContext(user, businessId, 'MANAGER');
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: scope.businessId },
    select: { id: true, publicId: true, variantKey: true, brandTheme: true },
  });

  const live = snapshotFromBusiness(business);
  const currentDraft = business.brandTheme?.draftTheme
    ? parseVisualStudioSnapshot(business.brandTheme.draftTheme, live)
    : live;

  const nextDraft =
    input.presetKey && isNorivaV5ThemeKey(input.presetKey)
      ? buildSnapshotFromPreset(input.presetKey, currentDraft.storefrontConfig)
      : parseVisualStudioSnapshot(
          {
            ...currentDraft,
            ...input,
            storefrontConfig: {
              ...currentDraft.storefrontConfig,
              ...(input.storefrontConfig ?? {}),
            },
          },
          currentDraft,
        );

  await prisma.$transaction(async (tx) => {
    await tx.brandTheme.upsert({
      where: { businessId: business.id },
      create: {
        businessId: business.id,
        draftTheme: nextDraft as unknown as Prisma.InputJsonValue,
        draftUpdatedAt: new Date(),
      },
      update: {
        draftTheme: nextDraft as unknown as Prisma.InputJsonValue,
        draftUpdatedAt: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        businessId: business.id,
        userId: user.id,
        action: 'brand.v5_draft_saved',
        entity: 'BrandTheme',
        entityId: business.id,
        metadata: {
          themePreset: nextDraft.storefrontConfig.themePreset,
          categoryStyle: nextDraft.storefrontConfig.categoryStyle,
          cardStyle: nextDraft.storefrontConfig.cardStyle,
          cloudKitchenMode: nextDraft.storefrontConfig.cloudKitchenMode,
        },
      },
    });
  });

  return { publicId: business.publicId, draft: nextDraft };
}

export async function discardVisualStudioDraft(user: AuthenticatedUser, businessId: string) {
  const scope = await requireTenantContext(user, businessId, 'MANAGER');
  await prisma.brandTheme.updateMany({
    where: { businessId: scope.businessId },
    data: { draftTheme: Prisma.DbNull, draftUpdatedAt: null },
  });
}

/**
 * Atomically publishes the current draft (or supplied snapshot) to live BrandTheme,
 * archives a BrandThemeVersion row for instant Rollback, and writes an AuditLog entry.
 */
export async function publishVisualStudioDraft(
  user: AuthenticatedUser,
  businessId: string,
  label?: string | null,
) {
  const scope = await requireTenantContext(user, businessId, 'MANAGER');
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: scope.businessId },
    select: { id: true, publicId: true, variantKey: true, brandTheme: true },
  });

  const live = snapshotFromBusiness(business);
  const toPublish = business.brandTheme?.draftTheme
    ? parseVisualStudioSnapshot(business.brandTheme.draftTheme, live)
    : live;
  // Daily offers have their own live editor. A stale visual design draft
  // must not undo presentation settings published from that editor.
  toPublish.storefrontConfig = {...toPublish.storefrontConfig,dailyOfferLayout:live.storefrontConfig.dailyOfferLayout, sectionPlan:live.storefrontConfig.sectionPlan, collectionLayouts:live.storefrontConfig.collectionLayouts, dealsSection:live.storefrontConfig.dealsSection};

  const result = await prisma.$transaction(async (tx) => {
    const latest = await tx.brandThemeVersion.findFirst({
      where: { businessId: business.id },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });

    // If this is the very first versioned publish, archive the pre-publish live state as v1
    // so the operator can always roll back to their exact original storefront.
    let nextVersion = (latest?.versionNumber ?? 0) + 1;
    if (!latest) {
      await tx.brandThemeVersion.create({
        data: {
          businessId: business.id,
          versionNumber: 1,
          label: 'الإصدار الأصلي قبل النشر · Pre-V5 Baseline',
          snapshot: live as unknown as Prisma.InputJsonValue,
          createdById: user.id,
        },
      });
      nextVersion = 2;
    }

    await tx.brandTheme.upsert({
      where: { businessId: business.id },
      create: {
        businessId: business.id,
        colorPrimary: toPublish.colorPrimary,
        colorSecondary: toPublish.colorSecondary,
        colorAccent: toPublish.colorAccent,
        colorBackground: toPublish.colorBackground,
        colorSurface: toPublish.colorSurface,
        colorText: toPublish.colorText,
        colorMuted: toPublish.colorMuted,
        colorBorder: toPublish.colorBorder,
        menuPage: toPublish.menuPage,
        menuCard: toPublish.menuCard,
        menuPrice: toPublish.menuPrice,
        menuSale: toPublish.menuSale,
        fontHeading: toPublish.fontHeading,
        fontBody: toPublish.fontBody,
        radiusScale: toPublish.radiusScale,
        textScale: toPublish.textScale,
        spacing: toPublish.spacing,
        imageShape: toPublish.imageShape,
        storefrontConfig: toPublish.storefrontConfig as unknown as Prisma.InputJsonValue,
        draftTheme: Prisma.DbNull,
        draftUpdatedAt: null,
        publishedVersion: nextVersion,
      },
      update: {
        colorPrimary: toPublish.colorPrimary,
        colorSecondary: toPublish.colorSecondary,
        colorAccent: toPublish.colorAccent,
        colorBackground: toPublish.colorBackground,
        colorSurface: toPublish.colorSurface,
        colorText: toPublish.colorText,
        colorMuted: toPublish.colorMuted,
        colorBorder: toPublish.colorBorder,
        menuPage: toPublish.menuPage,
        menuCard: toPublish.menuCard,
        menuPrice: toPublish.menuPrice,
        menuSale: toPublish.menuSale,
        fontHeading: toPublish.fontHeading,
        fontBody: toPublish.fontBody,
        radiusScale: toPublish.radiusScale,
        textScale: toPublish.textScale,
        spacing: toPublish.spacing,
        imageShape: toPublish.imageShape,
        storefrontConfig: toPublish.storefrontConfig as unknown as Prisma.InputJsonValue,
        draftTheme: Prisma.DbNull,
        draftUpdatedAt: null,
        publishedVersion: nextVersion,
      },
    });

    await tx.business.update({
      where: { id: business.id },
      data: { variantKey: toPublish.variantKey },
    });

    await tx.brandThemeVersion.create({
      data: {
        businessId: business.id,
        versionNumber: nextVersion,
        label:
          label?.trim().slice(0, 100) ||
          `v${nextVersion} · ${toPublish.storefrontConfig.themePreset}`,
        snapshot: toPublish as unknown as Prisma.InputJsonValue,
        createdById: user.id,
      },
    });

    await tx.auditLog.create({
      data: {
        businessId: business.id,
        userId: user.id,
        action: 'brand.v5_published',
        entity: 'BrandTheme',
        entityId: business.id,
        metadata: {
          versionNumber: nextVersion,
          themePreset: toPublish.storefrontConfig.themePreset,
        },
      },
    });

    return { versionNumber: nextVersion };
  });

  return { publicId: business.publicId, versionNumber: result.versionNumber, published: toPublish };
}

/**
 * Restores any previous BrandThemeVersion snapshot for one-click Rollback.
 */
export async function restoreBrandThemeVersion(
  user: AuthenticatedUser,
  businessId: string,
  versionId: string,
) {
  const scope = await requireTenantContext(user, businessId, 'MANAGER');
  const [business, target] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: scope.businessId },
      select: { id: true, publicId: true, variantKey: true, brandTheme: true },
    }),
    prisma.brandThemeVersion.findFirst({
      where: { id: versionId, businessId: scope.businessId },
    }),
  ]);
  if (!target) {
    throw new Error('لم يتم العثور على هذا الإصدار لهذا المطعم.');
  }

  const live = snapshotFromBusiness(business);
  const restored = parseVisualStudioSnapshot(target.snapshot, live);
  restored.storefrontConfig = {...restored.storefrontConfig,dailyOfferLayout:live.storefrontConfig.dailyOfferLayout, sectionPlan:live.storefrontConfig.sectionPlan, collectionLayouts:live.storefrontConfig.collectionLayouts, dealsSection:live.storefrontConfig.dealsSection};

  const nextVersion = await prisma.$transaction(async (tx) => {
    const latest = await tx.brandThemeVersion.findFirst({
      where: { businessId: business.id },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    const num = (latest?.versionNumber ?? 0) + 1;

    await tx.brandTheme.upsert({
      where: { businessId: business.id },
      create: {
        businessId: business.id,
        colorPrimary: restored.colorPrimary,
        colorSecondary: restored.colorSecondary,
        colorAccent: restored.colorAccent,
        colorBackground: restored.colorBackground,
        colorSurface: restored.colorSurface,
        colorText: restored.colorText,
        colorMuted: restored.colorMuted,
        colorBorder: restored.colorBorder,
        menuPage: restored.menuPage,
        menuCard: restored.menuCard,
        menuPrice: restored.menuPrice,
        menuSale: restored.menuSale,
        fontHeading: restored.fontHeading,
        fontBody: restored.fontBody,
        radiusScale: restored.radiusScale,
        textScale: restored.textScale,
        spacing: restored.spacing,
        imageShape: restored.imageShape,
        storefrontConfig: restored.storefrontConfig as unknown as Prisma.InputJsonValue,
        draftTheme: Prisma.DbNull,
        draftUpdatedAt: null,
        publishedVersion: num,
      },
      update: {
        colorPrimary: restored.colorPrimary,
        colorSecondary: restored.colorSecondary,
        colorAccent: restored.colorAccent,
        colorBackground: restored.colorBackground,
        colorSurface: restored.colorSurface,
        colorText: restored.colorText,
        colorMuted: restored.colorMuted,
        colorBorder: restored.colorBorder,
        menuPage: restored.menuPage,
        menuCard: restored.menuCard,
        menuPrice: restored.menuPrice,
        menuSale: restored.menuSale,
        fontHeading: restored.fontHeading,
        fontBody: restored.fontBody,
        radiusScale: restored.radiusScale,
        textScale: restored.textScale,
        spacing: restored.spacing,
        imageShape: restored.imageShape,
        storefrontConfig: restored.storefrontConfig as unknown as Prisma.InputJsonValue,
        draftTheme: Prisma.DbNull,
        draftUpdatedAt: null,
        publishedVersion: num,
      },
    });

    await tx.business.update({
      where: { id: business.id },
      data: { variantKey: restored.variantKey },
    });

    await tx.brandThemeVersion.create({
      data: {
        businessId: business.id,
        versionNumber: num,
        label: `استعادة الإصدار v${target.versionNumber} · Restored v${target.versionNumber}`,
        snapshot: restored as unknown as Prisma.InputJsonValue,
        createdById: user.id,
      },
    });

    await tx.auditLog.create({
      data: {
        businessId: business.id,
        userId: user.id,
        action: 'brand.v5_restored',
        entity: 'BrandTheme',
        entityId: business.id,
        metadata: {
          restoredFromVersion: target.versionNumber,
          newVersionNumber: num,
          themePreset: restored.storefrontConfig.themePreset,
        },
      },
    });

    return num;
  });

  return { publicId: business.publicId, versionNumber: nextVersion, restored };
}
