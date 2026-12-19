import { randomUUID } from 'node:crypto';
import { Prisma, type Business } from '@/generated/prisma/client';
import { generatePublicId } from '@/lib/public-id';
import { prisma } from '@/server/db/client';
import { derivativeKey } from '@/server/media/derivatives';
import { getStorage } from '@/server/storage';
import { requireTenantContext, TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { ValidationError } from './business-service';
import { isFoodBusinessType } from './validation';

export const RESTAURANT_COPY_OPTIONS = ['catalogue', 'images', 'branding', 'offers', 'channelPrices'] as const;
type CopyOption = (typeof RESTAURANT_COPY_OPTIONS)[number];
const json = (value: Prisma.JsonValue | null) => value === null ? Prisma.DbNull : value as Prisma.InputJsonValue;

interface CopyInput {
  slug: string; nameAr: string; nameEn?: string; branchName?: string; copyBranches?: boolean; options: CopyOption[];
  selectedBranchIds?: string[];
  sourceBranchId?: string;
  upgradeExisting?: boolean;
  asBranch?: { key: string };
}

type WriteCopy = (tx: Prisma.TransactionClient) => Promise<Business>;

export async function duplicateRestaurant(user: AuthenticatedUser, sourceId: string, input: CopyInput) {
  if (user.role !== 'SUPER_ADMIN') throw new TenantAccessError('Only platform staff may create a restaurant');
  const scope = await requireTenantContext(user, sourceId, 'MANAGER');
  const storage = getStorage();
  const written: string[] = [];
  try {
    const writeCopy = await prepareCopy(user, scope.businessId, input, storage, written, new Set());
    return await prisma.$transaction(writeCopy, { timeout: 120_000 });
  } catch (error) {
    await Promise.allSettled(written.map((key) => storage.delete(key)));
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ValidationError('This copy already exists or a key was reserved concurrently. Refresh the restaurant list.');
    }
    throw error;
  }
}

async function prepareCopy(user: AuthenticatedUser, sourceId: string, input: CopyInput,
  storage: ReturnType<typeof getStorage>, written: string[], ancestors: ReadonlySet<string>): Promise<WriteCopy> {
  if (ancestors.has(sourceId)) throw new ValidationError('The linked branch hierarchy contains a cycle.');
  const lineage = new Set([...ancestors, sourceId]);
  const flags = new Set(input.asBranch ? RESTAURANT_COPY_OPTIONS : input.options);
  const branchDestination = input.asBranch;
  if (branchDestination && input.copyBranches) throw new ValidationError('Choose a restaurant copy or a branch copy.');
  const source = await prisma.business.findUniqueOrThrow({
    where: { id: sourceId },
    include: {
      brandTheme: true,
      workspaceForBranch: { select: { businessId: true, deletedAt: true } },
      media: flags.has('images'),
      menus: { include: { independentBranch: { select: { id: true } }, design: true, categories: { include: {
        items: { include: { gallery: true, modifiers: true, channelListings: true } },
      } } } },
      modifierGroups: { include: { options: true } },
      offers: true, heroBanners: true, deliveryZones: true,
      branches: { where: { deletedAt: null }, include: { overrides: true, channelPrices: true } },
    },
  });
  if (!isFoodBusinessType(source.type)) throw new ValidationError('Choose a food business to copy.');
  if (await prisma.business.findUnique({ where: { slug: input.slug }, select: { id: true } })) {
    throw new ValidationError('A restaurant with this key already exists.');
  }

  const legacyBranch = input.sourceBranchId ? source.branches.find(({ id }) => id === input.sourceBranchId) : undefined;
  if (input.sourceBranchId && (!legacyBranch || legacyBranch.workspaceBusinessId)) {
    throw new ValidationError('Choose a current legacy branch or copy its independent workspace.');
  }
  if (input.upgradeExisting && !legacyBranch) throw new ValidationError('A legacy branch is required for in-place conversion.');
  const copyLocations = input.copyBranches || Boolean(branchDestination && source.workspaceForBranch);
  const selected = input.selectedBranchIds ? new Set(input.selectedBranchIds) : null;
  const branches = legacyBranch ? [legacyBranch] : copyLocations ? source.branches.filter(({ id }) => !selected || selected.has(id)) : [];
  if (selected && branches.length !== selected.size) throw new ValidationError('A selected branch no longer belongs to this restaurant.');
  const parentBusinessId = branchDestination && source.workspaceForBranch && !source.workspaceForBranch.deletedAt
    ? source.workspaceForBranch.businessId : sourceId;
  const childCopies = new Map<string, WriteCopy>();
  for (const branch of branches) {
    if (!branch.workspaceBusinessId) continue;
    childCopies.set(branch.id, await prepareCopy(user, branch.workspaceBusinessId, {
      slug: `branch-${randomUUID()}`, nameAr: branch.nameAr, nameEn: branch.nameEn ?? undefined,
      copyBranches: true, options: input.options,
    }, storage, written, lineage));
  }
  const branchKeys = new Set(branches.map(({ key }) => key));
  const publicId = generatePublicId();
  const copyLink = (url: string | null) => {
    if (!url) return url;
    return url.replace(new RegExp(`(^|/)(m/${source.publicId})(?=/|[?#]|$)`), `$1m/${publicId}`);
  };
  const images = new Map<string, { storageKey: string; derivativeWidths: number[] }>();
  for (const image of (source.media ?? [])) {
    const extension = /\.[a-z0-9]+$/i.exec(image.storageKey)?.[0] ?? '';
    const storageKey = `businesses/${publicId}/media/${randomUUID()}${extension}`;
    const derivativeWidths: number[] = [];
    if (!image.sourceUrl) {
      const original = await storage.get(image.storageKey);
      if (!original) throw new ValidationError(`Cannot copy the original image "${image.originalName ?? image.id}". Restore it or copy without images.`);
      await storage.put({ key: storageKey, body: original, contentType: image.contentType });
      written.push(storageKey);
      for (const width of image.derivativeWidths) {
        const data = await storage.get(derivativeKey(image.storageKey, width));
        if (!data) continue;
        const key = derivativeKey(storageKey, width);
        await storage.put({ key, body: data, contentType: 'image/webp' });
        written.push(key);
        derivativeWidths.push(width);
      }
    }
    images.set(image.id, { storageKey, derivativeWidths });
  }

  return async (tx) => {
    const business = await tx.business.create({ data: {
      publicId, slug: input.slug, nameAr: input.nameAr, nameEn: input.nameEn, type: source.type,
      status: 'DRAFT', defaultLocale: source.defaultLocale, currency: source.currency,
      templateKey: source.templateKey, variantKey: source.variantKey, heroIntervalSec: source.heroIntervalSec,
      descriptionAr: source.descriptionAr, descriptionEn: source.descriptionEn,
      addressAr: legacyBranch?.addressAr ?? source.addressAr, addressEn: legacyBranch?.addressEn ?? source.addressEn,
      googleMapsUrl: legacyBranch?.googleMapsUrl ?? source.googleMapsUrl,
      phone: legacyBranch?.phone ?? source.phone, whatsapp: legacyBranch?.whatsapp ?? source.whatsapp, email: source.email, website: source.website,
      instagram: source.instagram, tiktok: source.tiktok, facebook: source.facebook, linkedin: source.linkedin, youtube: source.youtube,
      workingHours: json(legacyBranch?.workingHours ?? source.workingHours), deliveryLat: source.deliveryLat, deliveryLng: source.deliveryLng,
      offersSignupEnabled: source.offersSignupEnabled, showPlatformFooter: source.showPlatformFooter,
      autoUpsell: source.autoUpsell, offersSort: source.offersSort, discountIncludesOptions: source.discountIncludesOptions,
    } });
    const businessId = business.id;
    await tx.businessMembership.create({ data: { userId: user.id, businessId, role: 'OWNER' } });
    await tx.deliveryZone.createMany({ data: source.deliveryZones.map(({ maxMeters, feeMinor, nameAr, nameEn }) =>
      ({ businessId, maxMeters, feeMinor, nameAr, nameEn })) });
    const menuIds = new Map<string, string>();
    const itemIds = new Map<string, string>();
    const mediaIds = new Map<string, string>();
    for (const { id, businessId: oldBusiness, createdAt, updatedAt, ...image } of (source.media ?? [])) {
      void oldBusiness; void createdAt; void updatedAt;
      const copied = images.get(id);
      if (copied) {
        const media = await tx.media.create({ data: { ...image, ...copied, businessId } });
        mediaIds.set(id, media.id);
      }
    }
    const mediaId = (old: string | null) => old ? mediaIds.get(old) ?? null : null;

    if (source.brandTheme && flags.has('branding')) {
      const { id, businessId: oldBusiness, createdAt, updatedAt, storefrontConfig, draftTheme, draftUpdatedAt, publishedVersion, ...brand } = source.brandTheme;
      void id; void oldBusiness; void createdAt; void updatedAt; void draftTheme; void draftUpdatedAt; void publishedVersion;
      await tx.brandTheme.create({ data: { ...brand, logoMediaId: mediaId(brand.logoMediaId), storefrontConfig: json(storefrontConfig), businessId } });
      await tx.business.update({ where: { id: businessId }, data: {
        logoMediaId: mediaId(source.logoMediaId), welcomeMediaId: mediaId(source.welcomeMediaId), ogMediaId: mediaId(source.ogMediaId),
      } });
    } else await tx.brandTheme.create({ data: { businessId } });

    if (flags.has('catalogue')) {
      const groupIds = new Map<string, string>();
      for (const { id, businessId: oldBusiness, createdAt, updatedAt, options, ...group } of source.modifierGroups) {
        void oldBusiness; void createdAt; void updatedAt;
        const copy = await tx.modifierGroup.create({ data: { ...group, businessId } });
        groupIds.set(id, copy.id);
        for (const { id: oldId, businessId: oldTenant, groupId, createdAt: created, updatedAt: updated, ...option } of options) {
          void oldId; void oldTenant; void groupId; void created; void updated;
          await tx.modifierOption.create({ data: { ...option, businessId, groupId: copy.id } });
        }
      }
      for (const { id: oldId, businessId: oldBusiness, createdAt, updatedAt, status, currentVersionId, independentBranch, categories, design, ...menu } of source.menus) {
        void oldBusiness; void createdAt; void updatedAt; void status; void currentVersionId;
        if (legacyBranch?.independentMenuId && oldId !== legacyBranch.independentMenuId) continue;
      if (independentBranch && !branches.some(({ id }) => id === independentBranch.id)) continue;
        const menuCopy = await tx.menu.create({ data: { ...menu, businessId, status: 'DRAFT', coverMediaId: mediaId(menu.coverMediaId) } });
        menuIds.set(oldId, menuCopy.id);
        if (design) {
          const { id, menuId, createdAt, updatedAt, ...fields } = design;
          void id; void menuId; void createdAt; void updatedAt;
          await tx.menuDesign.create({ data: { ...fields, businessId, menuId: menuCopy.id } });
        }
        const categoryIds = new Map<string, string>();
        for (const { id, businessId: oldTenant, menuId, parentId, createdAt: created, updatedAt: updated, items, ...category } of categories) {
          void oldTenant; void menuId; void parentId; void created; void updated;
          const categoryCopy = await tx.menuCategory.create({ data: {
            ...category, businessId, menuId: menuCopy.id, imageMediaId: mediaId(category.imageMediaId), sectionBannerMediaId: mediaId(category.sectionBannerMediaId), deviceStyles: json(category.deviceStyles),
          } });
          categoryIds.set(id, categoryCopy.id);
          for (const { id, businessId: tenant, categoryId, createdAt, updatedAt, gallery, modifiers, channelListings, ...item } of items) {
            void id; void tenant; void categoryId; void createdAt; void updatedAt;
            const itemCopy = await tx.menuItem.create({ data: {
              ...item, businessId, categoryId: categoryCopy.id, imageMediaId: mediaId(item.imageMediaId),
              discountBranchKeys: item.discountBranchKeys.filter((key) => branchKeys.has(key))
                .map((key) => legacyBranch && branchDestination ? branchDestination.key : key),
              ...(flags.has('offers') && (!item.discountBranchKeys.length || item.discountBranchKeys.some((key) => branchKeys.has(key)))
                ? {} : { discountEnabled: false, discountValue: null, discountStartsAt: null, discountEndsAt: null }),
            } });
            itemIds.set(id, itemCopy.id);
            for (const link of gallery) {
              const copiedMedia = mediaId(link.mediaId);
              if (copiedMedia) await tx.menuItemImage.create({ data: { itemId: itemCopy.id, mediaId: copiedMedia, sortOrder: link.sortOrder } });
            }
            for (const link of modifiers) {
              const groupId = groupIds.get(link.groupId);
              if (groupId) await tx.menuItemModifierGroup.create({ data: { businessId, groupId, itemId: itemCopy.id, sortOrder: link.sortOrder } });
            }
            if (flags.has('channelPrices') && channelListings.length) {
              await tx.channelListing.createMany({ data: channelListings.map(({ itemId, updatedAt, ...listing }) => {
                void itemId; void updatedAt;
                return { ...listing, itemId: itemCopy.id };
              }) });
            }
          }
        }
        for (const category of categories) {
          const id = categoryIds.get(category.id);
          const parentId = category.parentId ? categoryIds.get(category.parentId) : undefined;
          if (id && parentId) await tx.menuCategory.update({ where: { id }, data: { parentId } });
        }
      }
    }
    if (flags.has('offers')) for (const { id, businessId: oldBusiness, createdAt, updatedAt, ctaUrl, ...offer } of source.offers) {
      void id; void oldBusiness; void createdAt; void updatedAt; void ctaUrl;
      await tx.offer.create({ data: { ...offer, businessId, imageMediaId: mediaId(offer.imageMediaId), ctaUrl: copyLink(ctaUrl) } });
    }
    for (const { id, businessId: oldBusiness, mediaId: oldMedia, createdAt, updatedAt, ctaUrl, ...banner } of source.heroBanners) {
      void id; void oldBusiness; void createdAt; void updatedAt;
      const copied = mediaId(oldMedia);
      if (copied) await tx.heroBanner.create({ data: { ...banner, businessId, mediaId: copied, ctaUrl: copyLink(ctaUrl) } });
    }
    for (const { id, businessId: oldBusiness, createdAt, updatedAt, independentMenuId, workspaceBusinessId, legacyMenuFallback, overrides, channelPrices, workingHours,
      deliveryOverride, directOrderPolicy, deliveryHours, ...branch } of branches) {
      void id; void oldBusiness; void createdAt; void updatedAt; void workspaceBusinessId; void legacyMenuFallback;
      const writeChild = childCopies.get(id);
      const workspace = writeChild ? await writeChild(tx) : null;
      const copy = await tx.branch.create({ data: {
        ...branch, ...(branch.key === 'main' && input.branchName ? { nameAr: input.branchName } : {}),
        ...(legacyBranch ? { key: branchDestination?.key ?? branch.key, nameAr: input.nameAr, nameEn: input.nameEn } : {}),
        businessId, isActive: Boolean(legacyBranch), workspaceBusinessId: workspace?.id, independentMenuId: !legacyBranch && independentMenuId ? menuIds.get(independentMenuId) : undefined,
        workingHours: json(workingHours), deliveryOverride: json(deliveryOverride), directOrderPolicy: json(directOrderPolicy),
        deliveryHours: json(deliveryHours),
      } });
      for (const override of overrides) {
        const itemId = itemIds.get(override.itemId);
        if (itemId) await tx.branchItemOverride.create({ data: { branchId: copy.id, itemId,
          priceMinor: override.priceMinor, availability: override.availability,
          discountOverride: flags.has('offers') ? json(override.discountOverride) : Prisma.DbNull,
        } });
      }
      if (flags.has('channelPrices')) for (const { branchId, itemId: sourceItemId, updatedAt, ...listing } of channelPrices) {
        void branchId; void updatedAt;
        const itemId = itemIds.get(sourceItemId);
        if (itemId) await tx.branchChannelListing.create({ data: { ...listing, branchId: copy.id, itemId } });
      }
    }
    if (input.upgradeExisting && legacyBranch) {
      if (!menuIds.size) throw new ValidationError('The branch has no menu to copy.');
      const linked = await tx.branch.updateMany({ where: {
        id: legacyBranch.id, businessId: sourceId, deletedAt: null, workspaceBusinessId: null, updatedAt: legacyBranch.updatedAt,
      }, data: { workspaceBusinessId: businessId, legacyMenuFallback: true } });
      if (linked.count !== 1) throw new ValidationError('The branch changed. Refresh before retrying.');
      await tx.auditLog.create({ data: {
        businessId: sourceId, userId: user.id, action: 'branch.workspace_upgraded',
        entity: 'branch', entityId: legacyBranch.id, metadata: { workspaceBusinessId: businessId },
      } });
    }
    if (branchDestination) {
      if (menuIds.size === 0) throw new ValidationError('The source must have at least one master menu.');
      const branch = await tx.branch.create({ data: {
        businessId: parentBusinessId, key: branchDestination.key, nameAr: input.nameAr,
        nameEn: input.nameEn, isActive: false, workspaceBusinessId: businessId,
      } });
      await tx.auditLog.create({ data: {
        businessId: parentBusinessId, userId: user.id, action: 'branch.workspace_created',
        entity: 'branch', entityId: branch.id, metadata: { workspaceBusinessId: businessId },
      } });
    }
    if (!input.upgradeExisting && !branchDestination && input.branchName && !branchKeys.has('main')) await tx.branch.create({ data: {
      businessId, key: 'main', nameAr: input.branchName, isActive: false,
    } });
    await tx.auditLog.create({ data: {
      action: 'business.duplicated', entity: 'business', entityId: businessId, businessId, userId: user.id,
      metadata: { sourceId, options: input.options, copyBranches: Boolean(input.copyBranches) },
    } });
    return business;
  };
}
