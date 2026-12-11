import { randomUUID } from 'node:crypto';
import { Prisma } from '@/generated/prisma/client';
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

export async function duplicateRestaurant(user: AuthenticatedUser, sourceId: string, input: {
  slug: string; nameAr: string; nameEn?: string; branchName?: string; options: CopyOption[];
}) {
  if (user.role !== 'SUPER_ADMIN') throw new TenantAccessError('Only platform staff may create a restaurant');
  const scope = await requireTenantContext(user, sourceId, 'MANAGER');
  const flags = new Set(input.options);
  const source = await prisma.business.findUniqueOrThrow({
    where: { id: scope.businessId },
    include: {
      brandTheme: true,
      media: flags.has('images'),
      menus: { include: { design: true, categories: { include: {
        items: { include: { gallery: true, modifiers: true, channelListings: true } },
      } } } },
      modifierGroups: { include: { options: true } },
      offers: true,
    },
  });
  if (!isFoodBusinessType(source.type)) throw new ValidationError('Choose a food business to copy.');
  if (await prisma.business.findUnique({ where: { slug: input.slug }, select: { id: true } })) {
    throw new ValidationError('A restaurant with this key already exists.');
  }

  const publicId = generatePublicId();
  const storage = getStorage();
  const written: string[] = [];
  try {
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

    return await prisma.$transaction(async (tx) => {
      const business = await tx.business.create({ data: {
        publicId, slug: input.slug, nameAr: input.nameAr, nameEn: input.nameEn, type: source.type,
        status: 'DRAFT', defaultLocale: source.defaultLocale, currency: source.currency,
        templateKey: source.templateKey, variantKey: source.variantKey, heroIntervalSec: source.heroIntervalSec,
        autoUpsell: source.autoUpsell, offersSort: source.offersSort, discountIncludesOptions: source.discountIncludesOptions,
      } });
      const businessId = business.id;
      await tx.businessMembership.create({ data: { userId: user.id, businessId, role: 'OWNER' } });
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
        const { id, businessId: oldBusiness, createdAt, updatedAt, storefrontConfig, ...brand } = source.brandTheme;
        void id; void oldBusiness; void createdAt; void updatedAt;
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
        for (const { id: oldId, businessId: oldBusiness, createdAt, updatedAt, status, currentVersionId, categories, design, ...menu } of source.menus) {
          void oldId; void oldBusiness; void createdAt; void updatedAt; void status; void currentVersionId;
          const menuCopy = await tx.menu.create({ data: { ...menu, businessId, status: 'DRAFT', coverMediaId: mediaId(menu.coverMediaId) } });
          if (design) {
            const { id, menuId, createdAt, updatedAt, ...fields } = design;
            void id; void menuId; void createdAt; void updatedAt;
            await tx.menuDesign.create({ data: { ...fields, businessId, menuId: menuCopy.id } });
          }
          const categoryIds = new Map<string, string>();
          for (const { id, businessId: oldTenant, menuId, parentId, createdAt: created, updatedAt: updated, items, ...category } of categories) {
            void oldTenant; void menuId; void parentId; void created; void updated;
            const categoryCopy = await tx.menuCategory.create({ data: {
              ...category, businessId, menuId: menuCopy.id, imageMediaId: mediaId(category.imageMediaId),
            } });
            categoryIds.set(id, categoryCopy.id);
            for (const { id, businessId: tenant, categoryId, createdAt, updatedAt, gallery, modifiers, channelListings, ...item } of items) {
              void id; void tenant; void categoryId; void createdAt; void updatedAt;
              const itemCopy = await tx.menuItem.create({ data: {
                ...item, businessId, categoryId: categoryCopy.id, imageMediaId: mediaId(item.imageMediaId),
                discountBranchKeys: [],
                ...(flags.has('offers') ? {} : { discountPercent: null, discountStartsAt: null, discountEndsAt: null }),
              } });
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
        await tx.offer.create({ data: { ...offer, businessId, imageMediaId: mediaId(offer.imageMediaId), isActive: false } });
      }
      if (input.branchName) await tx.branch.create({ data: {
        businessId, key: 'main', nameAr: input.branchName, isActive: false,
      } });
      await tx.auditLog.create({ data: {
        action: 'business.duplicated', entity: 'business', entityId: businessId, businessId, userId: user.id,
        metadata: { sourceId: scope.businessId, options: input.options },
      } });
      return business;
    }, { timeout: 60_000 });
  } catch (error) {
    await Promise.allSettled(written.map((key) => storage.delete(key)));
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ValidationError('This copy already exists or a key was reserved concurrently. Refresh the restaurant list.');
    }
    throw error;
  }
}
