import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';
import { createBusiness, createCategory, deleteBranch, deleteCategory, publishMenu, updateBranch, setCategoryArchived, updateCategory } from '@/server/admin/business-service';
import {
  duplicateCategory,
  duplicateItem,
  duplicateMenu,
  move,
  reorder,
} from '@/server/admin/structure-service';
import { duplicateRestaurant } from '@/server/admin/duplicate-restaurant';
import { getPublicProfile } from '@/server/profile/repository';
import { resetEnvCache } from '@/lib/env';
import { resolveDatabase } from '../database';

/**
 * Duplication and ordering, against a real database.
 *
 * The properties worth asserting are the ones that make a copy *safe* — that
 * it does not publish itself, does not inherit a publication history it never
 * had, and does not collide with the rows it was copied from — and the one
 * that makes reordering safe: that it cannot touch another tenant's rows.
 */

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' });
const prisma = new PrismaClient({ adapter });

const databaseReachable = await resolveDatabase(() => prisma.$queryRaw`SELECT 1`);

const SLUG = 'structure-fixture';
const OTHER_SLUG = 'structure-other';
const EMAIL = 'structure-fixture@example.test';

let businessId = '';
let publicId = '';
let menuId = '';
let categoryId = '';
let orderingCategoryId = '';
let otherBusinessId = '';
let otherCategoryId = '';
let user = { id: '', role: 'SUPER_ADMIN' as const };

async function removeFixture() {
  await prisma.business.deleteMany({ where: { slug: { in: [SLUG, OTHER_SLUG] } } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
}

async function makeBusiness(slug: string, nameEn: string) {
  return createBusiness(user, {
    slug,
    type: 'RESTAURANT',
    status: 'ACTIVE',
    defaultLocale: 'ar',
    currency: 'SAR',
    nameAr: 'مطعم',
    nameEn,
  } as Parameters<typeof createBusiness>[1]);
}

beforeAll(async () => {
  process.env.PUBLIC_URL = 'https://menu.example.com';
  resetEnvCache();
  if (!databaseReachable) return;

  await removeFixture();

  const staff = await prisma.user.create({
    data: { email: EMAIL, name: 'Structure Fixture', role: 'SUPER_ADMIN' },
  });
  user = { id: staff.id, role: 'SUPER_ADMIN' };

  const business = await makeBusiness(SLUG, 'Structure Fixture');
  businessId = business.id;
  publicId = business.publicId;

  const menu = await prisma.menu.create({
    data: { businessId, key: 'main', titleAr: 'القائمة', titleEn: 'Main Menu', status: 'DRAFT' },
  });
  menuId = menu.id;

  const category = await prisma.menuCategory.create({
    data: { menuId, businessId, key: 'mains', nameAr: 'الأطباق', nameEn: 'Mains', sortOrder: 0 },
  });
  categoryId = category.id;

  await prisma.menuItem.createMany({
    data: [
      { categoryId: category.id, businessId, itemCode: 'SF-001', nameAr: 'برجر', nameEn: 'Burger', priceMinor: 3800, currency: 'SAR', sortOrder: 0 },
      { categoryId: category.id, businessId, itemCode: 'SF-002', nameAr: 'سلطة', nameEn: 'Salad', priceMinor: 2200, currency: 'SAR', sortOrder: 1 },
      { categoryId: category.id, businessId, itemCode: 'SF-003', nameAr: 'حساء', nameEn: 'Soup', priceMinor: 1800, currency: 'SAR', sortOrder: 2 },
    ],
  });

  /*
   * Ordering gets a category of its own. Sharing one with the duplication
   * tests made the assertions depend on test order: a copied item lands in the
   * same section and quietly becomes a fourth sibling.
   */
  const ordering = await prisma.menuCategory.create({
    data: { menuId, businessId, key: 'ordering', nameAr: 'الترتيب', nameEn: 'Ordering', sortOrder: 1 },
  });
  orderingCategoryId = ordering.id;

  await prisma.menuItem.createMany({
    data: [
      { categoryId: ordering.id, businessId, itemCode: 'SO-001', nameAr: 'أ', priceMinor: 100, currency: 'SAR', sortOrder: 0 },
      { categoryId: ordering.id, businessId, itemCode: 'SO-002', nameAr: 'ب', priceMinor: 200, currency: 'SAR', sortOrder: 1 },
      { categoryId: ordering.id, businessId, itemCode: 'SO-003', nameAr: 'ج', priceMinor: 300, currency: 'SAR', sortOrder: 2 },
    ],
  });

  await publishMenu(user, businessId, menuId);

  const other = await makeBusiness(OTHER_SLUG, 'Structure Other');
  otherBusinessId = other.id;

  const otherMenu = await prisma.menu.create({
    data: { businessId: otherBusinessId, key: 'main', titleAr: 'قائمة', status: 'DRAFT' },
  });
  const otherCategory = await prisma.menuCategory.create({
    data: { menuId: otherMenu.id, businessId: otherBusinessId, key: 'x', nameAr: 'س', sortOrder: 0 },
  });
  otherCategoryId = otherCategory.id;
});

afterAll(async () => {
  if (databaseReachable) await removeFixture();
  await prisma.$disconnect();
});

describe.skipIf(!databaseReachable)('duplicateMenu', () => {
  it('copies the structure without copying the publication', async () => {
    const copy = await duplicateMenu(user, businessId, menuId);

    // A copy is work in progress: never live, never carrying a history it
    // did not earn.
    expect(copy.status).toBe('DRAFT');
    expect(copy.currentVersionId).toBeNull();
    expect(await prisma.menuVersion.count({ where: { menuId: copy.id } })).toBe(0);

    // The key is derived and readable, because it lands in the public URL.
    expect(copy.key).toBe('main-copy');

    const categories = await prisma.menuCategory.findMany({
      where: { menuId: copy.id },
      include: { items: true },
    });

    // Both sections of the source menu, with all six of their items.
    expect(categories).toHaveLength(2);
    expect(categories.flatMap((category) => category.items)).toHaveLength(6);
  });

  it('rewrites item codes, which are unique per business', async () => {
    const copy = await duplicateMenu(user, businessId, menuId);

    const codes = (
      await prisma.menuItem.findMany({
        where: { businessId, category: { menuId: copy.id } },
        select: { itemCode: true },
      })
    ).map((row) => row.itemCode);

    expect(codes).toHaveLength(6);
    for (const code of codes) expect(code).not.toBe('SF-001');
    // Every rewritten code is distinct, or the copy would have collided with
    // itself rather than only with its source.
    expect(new Set(codes).size).toBe(codes.length);

    // And the originals are untouched.
    expect(
      await prisma.menuItem.findFirst({ where: { businessId, itemCode: 'SF-001' } }),
    ).not.toBeNull();
  });

  it('does not put the copy in front of a visitor', async () => {
    const profile = await getPublicProfile(publicId);
    expect(profile?.menus.map((menu) => menu.key)).toEqual(['main']);
  });

  it('refuses a menu belonging to another business', async () => {
    await expect(duplicateMenu(user, otherBusinessId, menuId)).rejects.toThrow(/not found/i);
  });
});

describe.skipIf(!databaseReachable)('duplicateCategory and duplicateItem', () => {
  it('copies a section with its items', async () => {
    const copy = await duplicateCategory(user, businessId, categoryId);

    expect(copy.key).toMatch(/^mains-copy/);
    expect(await prisma.menuItem.count({ where: { categoryId: copy.id } })).toBe(3);
  });

  it('copies an item hidden, so a placeholder is never offered to a customer', async () => {
    const source = await prisma.menuItem.findFirstOrThrow({
      where: { businessId, itemCode: 'SF-001' },
    });

    const copy = await duplicateItem(user, businessId, source.id);

    expect(copy.availability).toBe('HIDDEN');
    expect(copy.itemCode).not.toBe('SF-001');
    expect(copy.priceMinor).toBe(source.priceMinor);
  });
});

describe.skipIf(!databaseReachable)('ordering', () => {
  async function codesInOrder() {
    const rows = await prisma.menuItem.findMany({
      where: { categoryId: orderingCategoryId },
      orderBy: [{ sortOrder: 'asc' }, { itemCode: 'asc' }],
      select: { itemCode: true },
    });
    return rows.map((row) => row.itemCode);
  }

  it('writes the order it is given', async () => {
    const items = await prisma.menuItem.findMany({
      where: { categoryId: orderingCategoryId },
      orderBy: { sortOrder: 'asc' },
      select: { id: true, itemCode: true },
    });

    const reversed = [...items].reverse().map((item) => item.id);
    await reorder(user, businessId, 'item', orderingCategoryId, reversed);

    expect(await codesInOrder()).toEqual(['SO-003', 'SO-002', 'SO-001']);
  });

  it('is idempotent — replaying the same order does not drift it', async () => {
    const items = await prisma.menuItem.findMany({
      where: { categoryId: orderingCategoryId },
      orderBy: { sortOrder: 'asc' },
      select: { id: true },
    });
    const order = items.map((item) => item.id);

    await reorder(user, businessId, 'item', orderingCategoryId, order);
    await reorder(user, businessId, 'item', orderingCategoryId, order);

    expect(await codesInOrder()).toEqual(['SO-003', 'SO-002', 'SO-001']);
  });

  it('moves one row one place, and stops at the end rather than erroring', async () => {
    const first = await prisma.menuItem.findFirstOrThrow({
      where: { categoryId: orderingCategoryId },
      orderBy: { sortOrder: 'asc' },
    });

    expect(await move(user, businessId, 'item', first.id, 'up')).toEqual({ moved: 0 });

    await move(user, businessId, 'item', first.id, 'down');
    const after = await codesInOrder();
    expect(after[0]).not.toBe(first.itemCode);
  });

  it('refuses a row that is not in the named parent', async () => {
    const foreign = await prisma.menuItem.findFirstOrThrow({ where: { businessId } });

    await expect(
      reorder(user, businessId, 'item', otherCategoryId, [foreign.id]),
    ).rejects.toThrow(/unknown item/i);
  });

  it('refuses duplicate ids rather than silently collapsing them', async () => {
    const item = await prisma.menuItem.findFirstOrThrow({ where: { categoryId: orderingCategoryId } });

    await expect(
      reorder(user, businessId, 'item', orderingCategoryId, [item.id, item.id]),
    ).rejects.toThrow(/twice/i);
  });
});

describe.skipIf(!databaseReachable)('food businesses only', () => {
  it('refuses to create a business that is not a food business', async () => {
    await expect(
      createBusiness(user, {
        slug: `salon-${Date.now().toString(36)}`,
        type: 'SALON',
        status: 'DRAFT',
        defaultLocale: 'ar',
        currency: 'SAR',
        nameAr: 'صالون',
        nameEn: null,
      } as Parameters<typeof createBusiness>[1]),
    ).rejects.toThrow(/restaurants, cafés, bakeries and dessert shops/);
  });
});

describe.skipIf(!databaseReachable)('category management', () => {
  it('validates tenant and hierarchy links, protects dishes and distinguishes archive from visibility', async () => {
    const input = { nameAr: 'القسم الفرعي', nameEn: 'Subcategory', descriptionAr: null, descriptionEn: null, isActive: true, isFeatured: false };
    await expect(createCategory(user, businessId, menuId, { ...input, parentId: otherCategoryId })).rejects.toThrow('main category');
    const child = await createCategory(user, businessId, menuId, { ...input, parentId: categoryId });
    try {
      expect(child.parentId).toBe(categoryId);
      await expect(createCategory(user, businessId, menuId, {
        ...input, nameAr: 'مستوى ثالث', parentId: child.id,
      })).rejects.toThrow('main category');
      await expect(deleteCategory(user, businessId, categoryId)).rejects.toThrow('still has');
      const update = { ...input, key: child.key, sortOrder: child.sortOrder, nameEn: 'Updated category', isActive: false };
      await updateCategory(user, businessId, child.id, update);
      expect(await prisma.menuCategory.findUnique({ where: { id: child.id } })).toMatchObject({
        nameEn: 'Updated category', isActive: false, archivedAt: null,
      });
      await setCategoryArchived(user, businessId, child.id, true);
      await expect(updateCategory(user, businessId, child.id, { ...update, isActive: true })).rejects.toThrow('Restore');
      await setCategoryArchived(user, businessId, child.id, false);
      expect(await prisma.menuCategory.findUnique({ where: { id: child.id } })).toMatchObject({ isActive: false, archivedAt: null });
    } finally {
      await deleteCategory(user, businessId, child.id);
    }
  });
});

describe.skipIf(!databaseReachable)('restaurant and branch duplication', () => {
  it('creates a separate unpublished tenant with fresh identifiers and copied prices', async () => {
    const slug = 'structure-rest-copy';
    await prisma.business.deleteMany({ where: { slug } });
    const sourceImage = await prisma.media.create({ data: {
      businessId, storageKey: 'external/structure-copy-test', sourceUrl: 'https://images.example.test/restaurant.webp',
      kind: 'CATEGORY_IMAGE', contentType: 'image/webp', sizeBytes: 0,
    } });
    const sourceItem = await prisma.menuItem.findFirstOrThrow({ where: { businessId, itemCode: 'SF-001' } });
    await prisma.menuItem.update({ where: { id: sourceItem.id }, data: { imageMediaId: sourceImage.id } });
    const sourceBranch = await prisma.branch.create({ data: {
      businessId, key: 'structure-full-copy', nameAr: 'فرع الأصل', directOrderPolicy: { enabled: true },
      overrides: { create: { itemId: sourceItem.id, priceMinor: 4200 } },
    } });
    const sourceBanner = await prisma.heroBanner.create({ data: {
      businessId, mediaId: sourceImage.id, headingAr: 'عرض', sortOrder: 3, ctaUrl: `/m/${publicId}`,
    } });
    const copy = await duplicateRestaurant(user, businessId, {
      slug, nameAr: 'مطعم مستقل', copyBranches: true, options: ['catalogue', 'images', 'branding', 'offers', 'channelPrices'],
    });
    try {
      expect(copy.publicId).not.toBe(publicId);
      expect(copy.status).toBe('DRAFT');
      const copiedDish = await prisma.menuItem.findFirstOrThrow({ where: { businessId: copy.id, itemCode: 'SF-001' } });
      expect(copiedDish.priceMinor).toBe(3800);
      expect(copiedDish.imageMediaId).not.toBe(sourceImage.id);
      expect(await prisma.media.findUnique({ where: { id: copiedDish.imageMediaId! } })).toMatchObject({
        businessId: copy.id, sourceUrl: sourceImage.sourceUrl,
      });
      const copiedBranch = await prisma.branch.findFirstOrThrow({
        where: { businessId: copy.id, key: sourceBranch.key }, include: { overrides: true },
      });
      expect(copiedBranch.id).not.toBe(sourceBranch.id);
      expect(copiedBranch).toMatchObject({
        isActive: false, directOrderPolicy: { enabled: true }, overrides: [{ itemId: copiedDish.id, priceMinor: 4200 }],
      });
      const copiedBanner = await prisma.heroBanner.findFirstOrThrow({ where: { businessId: copy.id } });
      expect(copiedBanner).toMatchObject({ mediaId: copiedDish.imageMediaId, sortOrder: 3, ctaUrl: `/m/${copy.publicId}` });
      await prisma.menuItem.update({ where: { id: copiedDish.id }, data: { priceMinor: 4900, imageMediaId: null } });
      await prisma.heroBanner.delete({ where: { id: copiedBanner.id } });
      await prisma.media.delete({ where: { id: copiedBanner.mediaId } });
      expect(await prisma.menuItem.findUnique({ where: { id: sourceItem.id } })).toMatchObject({
        priceMinor: 3800, imageMediaId: sourceImage.id,
      });
      expect(await prisma.heroBanner.findUnique({ where: { id: sourceBanner.id } })).not.toBeNull();
      expect(await prisma.menuVersion.count({ where: { menu: { businessId: copy.id } } })).toBe(0);
      expect(await prisma.customer.count({ where: { businessId: copy.id } })).toBe(0);
      await expect(duplicateRestaurant(user, businessId, {
        slug, nameAr: 'نسخة مكررة', options: ['catalogue'],
      })).rejects.toThrow('already exists');
    } finally {
      await prisma.business.delete({ where: { id: copy.id } });
    }
  });

  it('copies every master menu into a linked branch workspace with its own assets and item prices', async () => {
    const slug = 'structure-branch-workspace';
    const second = await prisma.menu.create({ data: { businessId, key: 'evening-workspace', titleAr: 'المساء',
      categories: { create: { businessId, key: 'evening', nameAr: 'وجبات المساء',
        items: { create: { businessId, itemCode: 'EVENING-WORKSPACE', nameAr: 'وجبة المساء', priceMinor: 5400 } },
      } },
    } });
    const copy = await duplicateRestaurant(user, businessId, { slug, nameAr: 'فرع مستقل كامل',
      options: [], asBranch: { key: slug },
    });
    try {
      const originalKeys = await prisma.menu.findMany({ where: { businessId, independentBranch: null }, select: { key: true },
        orderBy: { key: 'asc' } });
      const copiedMenus = await prisma.menu.findMany({ where: { businessId: copy.id }, orderBy: { key: 'asc' } });
      expect(copiedMenus.map(({ key }) => ({ key }))).toEqual(originalKeys);
      expect(copiedMenus.every(({ status }) => status === 'DRAFT')).toBe(true);
      expect(await prisma.branch.findFirst({ where: { businessId, key: slug } })).toMatchObject({
        workspaceBusinessId: copy.id, isActive: false,
      });
      const copiedDish = await prisma.menuItem.findFirstOrThrow({ where: { businessId: copy.id, itemCode: 'EVENING-WORKSPACE' } });
      await prisma.menuItem.update({ where: { id: copiedDish.id }, data: { priceMinor: 8800 } });
      expect(await prisma.menuItem.findFirst({ where: { businessId, itemCode: 'EVENING-WORKSPACE' } }))
        .toMatchObject({ priceMinor: 5400 });
      const parentBranch = await prisma.branch.findFirstOrThrow({ where: { workspaceBusinessId: copy.id } });
      await deleteBranch(user, businessId, parentBranch.id);
      expect(await prisma.business.findUnique({ where: { id: copy.id } })).toMatchObject({ status: 'INACTIVE' });
    } finally {
      await prisma.branch.deleteMany({ where: { workspaceBusinessId: copy.id } });
      await prisma.business.delete({ where: { id: copy.id } });
      await prisma.menu.delete({ where: { id: second.id } });
    }
  });

  it('upgrades a legacy Sabah branch in place and clones its linked workspace with the restaurant', async () => {
    const source = await prisma.business.findUniqueOrThrow({ where: { publicId: 'SBH001' } });
    const dish = await prisma.menuItem.findFirstOrThrow({ where: { businessId: source.id, priceMinor: { not: null } } });
    const branch = await prisma.branch.create({ data: {
      businessId: source.id, key: 'sahafa-release-qa', nameAr: 'الصحافة', isActive: true, phone: '+966555010222',
      overrides: { create: { itemId: dish.id, priceMinor: 4500 } },
    } });
    const order = await prisma.customerOrder.create({ data: {
      businessId: source.id, branchKey: branch.key, orderType: 'pickup', currency: 'SAR', subtotalMinor: 4500,
      totalMinor: 4500, itemCount: 1,
    } });
    const created: string[] = [];
    const opts = ['catalogue', 'images', 'branding', 'offers', 'channelPrices'] as const;
    try {
      const detached = await duplicateRestaurant(user, source.id, {
        slug: 'sahafa-release-standalone-qa', nameAr: 'الصحافة مطعم مستقل', options: [...opts], sourceBranchId: branch.id,
      });
      created.push(detached.id);
      expect(await prisma.branch.findFirst({ where: { businessId: detached.id, key: branch.key } })).toMatchObject({ isActive: true });
      const workspace = await duplicateRestaurant(user, source.id, {
        slug: 'sahafa-release-upgrade-qa', nameAr: branch.nameAr, options: [...opts],
        sourceBranchId: branch.id, upgradeExisting: true,
      });
      created.push(workspace.id);
      expect(await prisma.branch.findUnique({ where: { id: branch.id } })).toMatchObject({
        key: branch.key, workspaceBusinessId: workspace.id, legacyMenuFallback: true, isActive: true,
      });
      expect(await getPublicProfile(source.publicId, { branchKey: branch.key })).toMatchObject({ activeBranchKey: branch.key });
      expect(await prisma.customerOrder.findUnique({ where: { id: order.id } })).toMatchObject({ businessId: source.id, branchKey: branch.key });
      const location = await prisma.branch.findFirstOrThrow({ where: { businessId: workspace.id, key: branch.key },
        include: { overrides: { include: { item: true } } } });
      expect(location.overrides).toEqual(expect.arrayContaining([expect.objectContaining({
        priceMinor: 4500, item: expect.objectContaining({ businessId: workspace.id, itemCode: dish.itemCode }),
      })]));
      const copy = await duplicateRestaurant(user, source.id, {
        slug: 'sahafa-release-parent-qa', nameAr: 'صباح الليل نسخة', options: [...opts],
        copyBranches: true, selectedBranchIds: [branch.id],
      });
      created.push(copy.id);
      const clonedBranch = await prisma.branch.findFirstOrThrow({ where: { businessId: copy.id, key: branch.key } });
      expect(await prisma.branch.count({ where: { businessId: copy.id } })).toBe(1);
      expect(clonedBranch.workspaceBusinessId).toBeTruthy();
      expect(clonedBranch.workspaceBusinessId).not.toBe(workspace.id);
      created.push(clonedBranch.workspaceBusinessId!);
      expect(await prisma.menuItem.count({ where: { businessId: clonedBranch.workspaceBusinessId! } }))
        .toBe(await prisma.menuItem.count({ where: { businessId: workspace.id } }));
      expect(await prisma.customerOrder.count({ where: { businessId: { in: created } } })).toBe(0);
    } finally {
      await prisma.customerOrder.delete({ where: { id: order.id } });
      await prisma.branch.delete({ where: { id: branch.id } });
      await prisma.business.deleteMany({ where: { id: { in: created } } });
    }
  }, 30_000);

  it('rehearses the Murooj and Qairawan branches using the isolated Sabah El Lail seed', async () => {
    const source = await prisma.business.findUniqueOrThrow({ where: { publicId: 'SBH001' }, include: {
      _count: { select: { items: true, categories: true, menus: true, media: true } },
    } });
    const originalDish = await prisma.menuItem.findFirstOrThrow({ where: { businessId: source.id, priceMinor: { not: null } } });
    const copies: { id: string; publicId: string }[] = [];
    const aliases: string[] = [];
    try {
      for (const [key, nameAr] of [['murooj-v4-qa', 'صباح الليل – المروج'], ['qairawan-v4-qa', 'صباح الليل – القيروان']] as const) {
        const copy = await duplicateRestaurant(user, source.id, { slug: key, nameAr, options: [], asBranch: { key } });
        copies.push(copy);
        const branch = await prisma.branch.findFirstOrThrow({ where: { workspaceBusinessId: copy.id } });
        aliases.push(branch.id);
        expect(await prisma.business.findUnique({ where: { id: copy.id }, include: {
          _count: { select: { items: true, categories: true, menus: true, media: true } },
        } })).toMatchObject({ _count: source._count });
        const media = await prisma.media.findFirstOrThrow({ where: { businessId: copy.id } });
        await prisma.business.update({ where: { id: copy.id }, data: { logoMediaId: media.id } });
        await prisma.heroBanner.create({ data: { businessId: copy.id, mediaId: media.id, headingAr: nameAr } });
        await prisma.menuItem.update({ where: { businessId_itemCode: { businessId: copy.id, itemCode: originalDish.itemCode } },
          data: { nameAr, priceMinor: originalDish.priceMinor! + 100 } });
        for (const menu of await prisma.menu.findMany({ where: { businessId: copy.id } })) await publishMenu(user, copy.id, menu.id);
        await prisma.business.update({ where: { id: copy.id }, data: { status: 'ACTIVE' } });
        expect(await getPublicProfile(copy.publicId)).toMatchObject({ publicId: copy.publicId });
      }
      expect(copies[0]!.publicId).not.toBe(copies[1]!.publicId);
      expect(await prisma.business.findUnique({ where: { id: source.id } })).toMatchObject({ logoMediaId: source.logoMediaId });
      expect(await prisma.menuItem.findUnique({ where: { id: originalDish.id } })).toMatchObject({
        nameAr: originalDish.nameAr, priceMinor: originalDish.priceMinor,
      });
      expect(await prisma.heroBanner.count({ where: { businessId: source.id, headingAr: { in: ['صباح الليل – المروج', 'صباح الليل – القيروان'] } } })).toBe(0);
      await deleteBranch(user, source.id, aliases[0]!);
      expect(await getPublicProfile(copies[0]!.publicId)).toBeNull();
      expect(await getPublicProfile(copies[1]!.publicId)).not.toBeNull();
    } finally {
      await prisma.branch.deleteMany({ where: { id: { in: aliases } } });
      await prisma.business.deleteMany({ where: { id: { in: copies.map(({ id }) => id) } } });
    }
  });

  it('copies and converts a shared branch with its own price and delivery configuration', async () => {
    const sourceItem = await prisma.menuItem.create({ data: {
      businessId, categoryId, itemCode: 'SF-BRANCH-PRICE', nameAr: 'طبق اختبار مستقل', priceMinor: 3800,
    } });
    const branch = await prisma.branch.create({ data: { businessId, key: 'shared-branch-copy', nameAr: 'فرع مشترك',
      directOrderPolicy: { enabled: true }, overrides: { create: { itemId: sourceItem.id, priceMinor: 4300 } },
    } });
    const newBranch = { key: 'new-branch-copy', nameAr: 'فرع جديد', isActive: false, sortOrder: 0,
      nameEn: null, addressAr: null, addressEn: null, phone: null, whatsapp: null, googleMapsUrl: null };
    const menuCopy = await duplicateMenu(user, businessId, menuId, newBranch, undefined, { id: branch.id, convert: false });
    const converted = await duplicateMenu(user, businessId, menuId, undefined, undefined, { id: branch.id, convert: true });
    try {
      expect(await prisma.branch.findUnique({ where: { id: branch.id } })).toMatchObject({
        independentMenuId: converted.id, isActive: false,
      });
      expect(await prisma.branch.findFirst({ where: { businessId, key: newBranch.key } })).toMatchObject({
        independentMenuId: menuCopy.id, directOrderPolicy: { enabled: true }, isActive: false,
      });
      for (const menu of [menuCopy, converted]) {
        expect(await prisma.menuItem.findFirst({ where: { category: { menuId: menu.id }, nameAr: sourceItem.nameAr } }))
          .toMatchObject({ priceMinor: 4300 });
      }
      expect(await prisma.menuItem.findUnique({ where: { id: sourceItem.id } })).toMatchObject({ priceMinor: 3800 });
    } finally {
      await prisma.branch.deleteMany({ where: { businessId, key: { in: [branch.key, newBranch.key] } } });
      await prisma.menu.deleteMany({ where: { businessId, id: { in: [menuCopy.id, converted.id] } } });
      await prisma.menuItem.delete({ where: { id: sourceItem.id } });
    }
  });

  it('closes a branch while preserving previous orders and guarding against reactivation', async () => {
    const branch = await prisma.branch.create({ data: { businessId, key: 'structure-retired', nameAr: 'فرع سابق' } });
    const order = await prisma.customerOrder.create({ data: {
      businessId, branchKey: branch.key, orderType: 'pickup', currency: 'SAR',
      subtotalMinor: 2500, totalMinor: 2500, itemCount: 1,
    } });
    try {
      await deleteBranch(user, businessId, branch.id);
      expect(await prisma.branch.findUnique({ where: { id: branch.id } }))
        .toMatchObject({ deletedAt: expect.any(Date), isActive: false });
      expect(await getPublicProfile(publicId, { branchKey: branch.key })).toMatchObject({ activeBranchKey: null });
      expect(await prisma.customerOrder.findUnique({ where: { id: order.id } })).toMatchObject({ branchKey: branch.key, totalMinor: 2500 });
      await expect(updateBranch(user, businessId, branch.id, {
        key: branch.key, nameAr: branch.nameAr, isActive: true, sortOrder: 0, nameEn: null,
        addressAr: null, addressEn: null, phone: null, whatsapp: null, googleMapsUrl: null,
      })).rejects.toThrow('Branch not found');
    } finally {
      await prisma.customerOrder.delete({ where: { id: order.id } });
      await prisma.branch.delete({ where: { id: branch.id } });
    }
  });

  it('keeps an independently published branch menu out of the shared homepage', async () => {
    const branch = {
      key: 'structure-independent', nameAr: 'فرع مستقل', nameEn: 'Independent branch',
      addressAr: null, addressEn: null, phone: null, whatsapp: null, googleMapsUrl: null,
      sortOrder: 0, isActive: true,
    };
    const sourceItem = await prisma.menuItem.findFirstOrThrow({ where: { businessId, itemCode: 'SF-001' } });
    const group = await prisma.modifierGroup.create({ data: {
      businessId, key: 'branch-copy-size', nameAr: 'الحجم', options: {
        create: { businessId, key: 'large', nameAr: 'كبير', priceDeltaMinor: 300 },
      },
    } });
    await prisma.menuItemModifierGroup.create({ data: { businessId, itemId: sourceItem.id, groupId: group.id } });
    const copy = await duplicateMenu(user, businessId, menuId, branch);
    try {
      const linked = await prisma.branch.findFirstOrThrow({ where: { businessId, key: branch.key } });
      expect(linked).toMatchObject({ independentMenuId: copy.id, isActive: false });
      expect(copy.status).toBe('DRAFT');
      const item = await prisma.menuItem.findFirstOrThrow({
        where: { category: { menuId: copy.id, key: 'mains' }, nameAr: sourceItem.nameAr,
          modifiers: { some: { group: { key: { startsWith: 'branch-copy-size-copy' } } } } },
        include: { modifiers: { include: { group: { include: { options: true } } } } },
      });
      const copiedGroup = item.modifiers.find(({ group }) => group.key.startsWith('branch-copy-size-copy'))?.group;
      expect(copiedGroup?.id).not.toBe(group.id);
      expect(copiedGroup?.options[0]?.priceDeltaMinor).toBe(300);
      await prisma.modifierOption.update({ where: { id: copiedGroup!.options[0]!.id }, data: { priceDeltaMinor: 500 } });
      expect(await prisma.modifierOption.findFirst({ where: { groupId: group.id } })).toMatchObject({ priceDeltaMinor: 300 });

      await expect(publishMenu(user, businessId, menuId, linked.id)).rejects.toThrow('Menu not found');
      await publishMenu(user, businessId, copy.id, linked.id);
      await prisma.branch.update({ where: { id: linked.id }, data: { isActive: true } });
      const [master, independent] = await Promise.all([
        getPublicProfile(publicId),
        getPublicProfile(publicId, { branchKey: branch.key }),
      ]);
      expect(master?.menus.map((menu) => menu.key)).not.toContain(copy.key);
      expect(independent?.menus.map((menu) => menu.key)).toEqual([copy.key]);
    } finally {
      await prisma.branch.deleteMany({ where: { businessId, key: branch.key } });
      await prisma.menu.delete({ where: { id: copy.id } });
    }
  });
});
