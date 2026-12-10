import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';
import { prisma } from '@/server/db/client';
import { createAsadDrafts } from '@/server/admin/asad-drafts';
import { TenantAccessError } from '@/server/tenancy/context';
import { getChannelCatalogue, getChannelExport, saveChannelListing } from '@/server/admin/channel-listings';
import { ItemConflictError, updateDish } from '@/server/menu-manage/service';
import { getLoyaltyWorkspace, redeemLoyaltyReward, saveLoyaltyProgram } from '@/server/loyalty/service';
import { setOrderStatus } from '@/server/customers/admin';
import { quoteCheckout } from '@/server/checkout/quote';
import { resolveDatabase } from '../database';

const databaseReachable = await resolveDatabase(() => prisma.$queryRaw`SELECT 1`);
const slug = 'asad-v2-draft-test';
const email = 'asad-v2-test@example.test';

describe.skipIf(!databaseReachable)('Asad classics drafts', () => {
  let businessId: string;
  let ownerId: string;
  let otherBusinessId: string;

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { name: 'Asad test owner', email, role: 'SUPER_ADMIN' } });
    ownerId = user.id;
    const business = await prisma.business.create({
      data: { slug, publicId: ASAD_MENU_ID, type: 'RESTAURANT', nameAr: 'أسد الحمرا', status: 'ACTIVE' },
    });
    businessId = business.id;
    const other = await prisma.business.create({
      data: { slug: `${slug}-other`, publicId: 'ASADT2', type: 'RESTAURANT', nameAr: 'مطعم آخر' },
    });
    otherBusinessId = other.id;
  });

  afterAll(async () => {
    await prisma.business.deleteMany({ where: { slug: { in: [slug, `${slug}-other`] } } });
    await prisma.user.deleteMany({ where: { email } });
    await prisma.$disconnect();
  });

  it('prepares all five bilingual dishes unpublished and leaves missing values unset', async () => {
    const owner = { id: ownerId, role: 'SUPER_ADMIN' as const };
    expect(await createAsadDrafts(owner, businessId)).toBe(5);
    const draft = await prisma.menu.findUniqueOrThrow({
      where: { businessId_key: { businessId, key: 'asad-classics-draft' } },
      include: { categories: { include: { items: { orderBy: { sortOrder: 'asc' } } } } },
    });
    try {
      expect(draft.status).toBe('DRAFT');
      expect(draft.currentVersionId).toBeNull();
      const dishes = draft.categories.flatMap(({ items }) => items);
      expect(dishes.map(({ nameAr, nameEn }) => [nameAr, nameEn])).toEqual([
        ['الدجاج البخاري المقلي مع الأرز', 'Fried Bukhari Chicken with Rice'],
        ['السليق بالدجاج', 'Saleeg with Chicken'],
        ['الجريش الأحمر', 'Red Jareesh'],
        ['الجريش الأبيض', 'White Jareesh'],
        ['البروستد مع الأرز', 'Broasted Chicken with Rice'],
      ]);
      for (const dish of dishes) {
        expect(dish).toMatchObject({ availability: 'HIDDEN', priceMinor: null, calories: null, imageMediaId: null });
      }
    } finally {
      await prisma.menu.delete({ where: { id: draft.id } });
    }
  });

  it('adds hidden unpriced drafts once, preserves the existing item and rejects a different restaurant', async () => {
    const owner = { id: ownerId, role: 'SUPER_ADMIN' as const };
    const menu = await prisma.menu.create({
      data: { businessId, key: 'live', titleAr: 'القائمة', status: 'ACTIVE' },
    });
    const category = await prisma.menuCategory.create({
      data: { businessId, menuId: menu.id, key: 'main', nameAr: 'الأطباق' },
    });
    const existing = await prisma.menuItem.create({
      data: { businessId, categoryId: category.id, itemCode: 'LIVE-JAREESH', nameAr: 'جريش أبيض', priceMinor: 900 },
    });

    expect(await createAsadDrafts(owner, businessId)).toBe(4);
    expect(await createAsadDrafts(owner, businessId)).toBe(0);
    await expect(createAsadDrafts(owner, otherBusinessId)).rejects.toBeInstanceOf(TenantAccessError);
    await expect(createAsadDrafts({ ...owner, role: 'STAFF' }, businessId)).rejects.toBeInstanceOf(TenantAccessError);

    const draft = await prisma.menu.findUniqueOrThrow({
      where: { businessId_key: { businessId, key: 'asad-classics-draft' } },
      include: { categories: { include: { items: true } } },
    });
    expect(draft.status).toBe('DRAFT');
    const draftItems = draft.categories.flatMap(({ items }) => items);
    expect(draftItems).toHaveLength(4);
    expect(draftItems).toEqual(
      expect.arrayContaining([expect.objectContaining({ availability: 'HIDDEN', priceMinor: null, calories: null })]),
    );
    expect(await prisma.menuItem.findUnique({ where: { id: existing.id } })).toEqual(existing);

    const edited = draftItems[0]!;
    const draftPricing = new FormData();
    for (const [field, value] of Object.entries({
      scope: 'draft', itemId: edited.id, channel: 'Website', available: 'on',
      price: '21', discount: '0', delivery: '0', fixedPayment: '0',
      commission: '0', payment: '0', feeTax: '0',
    })) draftPricing.set(field, value);
    await saveChannelListing(owner, businessId, draftPricing);
    const internalCatalogue = await getChannelCatalogue(owner, businessId, edited.id, 'Website', true);
    expect(internalCatalogue.listings).toMatchObject([{ priceMinor: 2100, available: false }]);
    expect(internalCatalogue.selected?.priceMinor).toBeNull();
    await expect(getChannelCatalogue(owner, businessId, edited.id)).rejects.toThrow();
    expect(await getChannelExport(owner, businessId, 'Website')).toEqual([]);

    const version = edited.updatedAt.toISOString();
    const edits = await Promise.allSettled([
      updateDish(owner, businessId, edited.id, { descriptionEn: 'First revision' }, version),
      updateDish(owner, businessId, edited.id, { descriptionEn: 'Second revision' }, version),
    ]);
    const saved = edits.find((result) => result.status === 'fulfilled');
    const rejected = edits.find((result) => result.status === 'rejected');
    expect(saved?.status).toBe('fulfilled');
    expect(rejected?.reason).toBeInstanceOf(ItemConflictError);
    expect(await prisma.menuItem.findUnique({ where: { id: edited.id } })).toMatchObject({
      descriptionEn: saved?.value.descriptionEn,
      availability: 'HIDDEN',
      priceMinor: null,
    });
  });

  it('persists an isolated channel price, protects concurrent edits and excludes hidden dishes from exports', async () => {
    const owner = { id: ownerId, role: 'SUPER_ADMIN' as const };
    const menu = await prisma.menu.create({ data: { businessId, key: 'catalogue', titleAr: 'الكتالوج', status: 'ACTIVE' } });
    const version = await prisma.menuVersion.create({ data: { menuId: menu.id, version: 1, publishedAt: new Date() } });
    await prisma.menu.update({ where: { id: menu.id }, data: { currentVersionId: version.id } });
    const category = await prisma.menuCategory.create({
      data: { businessId, menuId: menu.id, key: 'chicken', nameAr: 'الدجاج' },
    });
    const item = await prisma.menuItem.create({
      data: { businessId, categoryId: category.id, itemCode: 'CHANNEL-CHICKEN', nameAr: 'دجاج', priceMinor: 3700 },
    });
    const fields = new FormData();
    for (const [key, value] of Object.entries({
      itemId: item.id, channel: 'HungerStation', price: '42', discount: '2', delivery: '7',
      fixedPayment: '0', commission: '21', payment: '2.5', feeTax: '15', available: 'on',
    })) fields.set(key, value);

    await saveChannelListing(owner, businessId, fields);
    await expect(saveChannelListing(owner, businessId, fields)).rejects.toThrow('تغيّر تسعير الصنف');
    await expect(saveChannelListing(owner, otherBusinessId, fields)).rejects.toBeInstanceOf(TenantAccessError);
    const saved = await getChannelCatalogue(owner, businessId, item.id);
    expect(saved.listings).toEqual([expect.objectContaining({ priceMinor: 4200, commissionBps: 2100, available: true })]);
    expect(saved.selected?.priceMinor).toBe(3700);

    fields.set('version', saved.listings[0]!.updatedAt.toISOString());
    fields.set('discount', '43');
    await expect(saveChannelListing(owner, businessId, fields)).rejects.toThrow('الخصم لا يتجاوز السعر');
    fields.set('discount', '2');
    fields.delete('available');
    const edits = await Promise.allSettled([
      saveChannelListing(owner, businessId, fields),
      saveChannelListing(owner, businessId, fields),
    ]);
    expect(edits.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(edits.find(({ status }) => status === 'rejected')).toEqual(
      expect.objectContaining({ reason: expect.objectContaining({ message: expect.stringContaining('تغيّر تسعير الصنف') }) }),
    );
    const audits = await prisma.auditLog.findMany({
      where: { businessId, entityId: item.id, action: 'channel_listing.updated' },
    });
    expect(audits).toHaveLength(2);
    expect(audits.map(({ metadata }) => metadata)).toContainEqual({
      channel: 'HungerStation', changes: { available: { from: true, to: false } },
    });
    expect(await getChannelExport(owner, businessId, 'HungerStation')).toEqual([
      expect.objectContaining({ priceMinor: 4200, available: false, item: expect.objectContaining({ itemCode: item.itemCode }) }),
    ]);
    expect(await getChannelExport(owner, businessId, 'Keeta')).toEqual([]);

    const firstHistory = await getChannelCatalogue(owner, businessId, item.id);
    expect(firstHistory.priceHistory).toMatchObject([{ previousMinor: null, priceMinor: 4200 }]);
    fields.set('version', firstHistory.listings[0]!.updatedAt.toISOString());
    fields.set('price', '43');
    await saveChannelListing(owner, businessId, fields);
    const changed = await getChannelCatalogue(owner, businessId, item.id);
    expect(changed.priceHistory).toEqual(expect.arrayContaining([
      expect.objectContaining({ previousMinor: null, priceMinor: 4200, currency: 'SAR' }),
      expect.objectContaining({ previousMinor: 4200, priceMinor: 4300, currency: 'SAR' }),
    ]));
    expect(changed.priceHistory).toHaveLength(2);
    expect(changed.selected?.priceMinor).toBe(3700);
    const branch = await prisma.branch.create({ data: { businessId, key: 'pickup-test', nameAr: 'فرع الاستلام' } });
    await prisma.branchItemOverride.create({ data: { branchId: branch.id, itemId: item.id, priceMinor: 3500 } });
    const group = await prisma.modifierGroup.create({
      data: {
        businessId, key: 'rice', nameAr: 'الأرز', minSelect: 1, maxSelect: 1,
        options: { create: { businessId, key: 'extra', nameAr: 'أرز إضافي', priceDeltaMinor: 200 } },
      },
    });
    await prisma.menuItemModifierGroup.create({ data: { businessId, itemId: item.id, groupId: group.id } });
    const quoteInput = {
      publicId: ASAD_MENU_ID, menuKey: 'catalogue', branchKey: branch.key, orderType: 'takeaway' as const,
      items: [{ code: item.itemCode, quantity: 2, selections: { rice: ['extra'] } }],
    };
    await expect(quoteCheckout(quoteInput)).resolves.toMatchObject({
      ok: true, currency: 'SAR', subtotalMinor: 7400, deliveryMinor: 0, totalMinor: 7400,
    });
    await expect(quoteCheckout({
      ...quoteInput, items: [{ code: item.itemCode, quantity: 2 }],
    })).resolves.toMatchObject({ ok: false, code: 'INVALID_CHOICES' });
    await expect(quoteCheckout({ ...quoteInput, branchKey: 'unknown' })).resolves.toMatchObject({
      ok: false, code: 'MENU_UNAVAILABLE',
    });
    expect((await getChannelCatalogue(owner, businessId, item.id, 'Keeta')).priceHistory).toEqual([]);
    await prisma.menuItem.update({ where: { id: item.id }, data: { availability: 'HIDDEN' } });
    expect(await getChannelExport(owner, businessId, 'HungerStation')).toEqual([]);
  });

  it('validates the delivery workflow and records only accepted transitions', async () => {
    const owner = { id: ownerId, role: 'SUPER_ADMIN' as const };
    const order = await prisma.customerOrder.create({
      data: { businessId, orderType: 'delivery', currency: 'SAR', totalMinor: 900, subtotalMinor: 900, itemCount: 1 },
    });
    await expect(setOrderStatus(owner, businessId, order.id, 'READY')).rejects.toThrow('does not allow');
    for (const next of ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED']) {
      await setOrderStatus(owner, businessId, order.id, next);
    }
    await expect(setOrderStatus(owner, businessId, order.id, 'CANCELLED')).rejects.toThrow('does not allow');
    expect(await prisma.customerOrder.findUnique({ where: { id: order.id } })).toMatchObject({ status: 'COMPLETED' });
    expect(await prisma.auditLog.count({ where: { businessId, entityId: order.id, action: 'order.status_changed' } })).toBe(5);
  });

  it('awards once on completion and processes concurrent retries as one reward', async () => {
    const owner = { id: ownerId, role: 'SUPER_ADMIN' as const };
    await saveLoyaltyProgram(owner, businessId, {
      enabled: true, spendStep: '10', pointsPerStep: 2, rewardCost: 4, rewardName: 'مكافأة اختبار',
    });
    const customer = await prisma.customer.create({
      data: { businessId, phone: '966500000111', name: 'Loyalty tester' },
    });
    const order = await prisma.customerOrder.create({
      data: {
        businessId, customerId: customer.id, orderType: 'takeaway', currency: 'SAR',
        status: 'READY', totalMinor: 3000, subtotalMinor: 3000, itemCount: 1,
      },
    });
    await Promise.all([
      setOrderStatus(owner, businessId, order.id, 'COMPLETED'),
      setOrderStatus(owner, businessId, order.id, 'COMPLETED'),
    ]);
    const reference = randomUUID();
    await expect(Promise.all([
      redeemLoyaltyReward(owner, businessId, customer.id, reference),
      redeemLoyaltyReward(owner, businessId, customer.id, reference),
    ])).resolves.toEqual(['مكافأة اختبار', 'مكافأة اختبار']);
    await expect(redeemLoyaltyReward(owner, businessId, customer.id, randomUUID())).rejects.toThrow('enough points');
    await expect(getLoyaltyWorkspace(owner, otherBusinessId)).rejects.toBeInstanceOf(TenantAccessError);

    const workspace = await getLoyaltyWorkspace(owner, businessId);
    expect(workspace.customers).toMatchObject([{ id: customer.id, loyaltyPoints: 2 }]);
    expect(workspace.entries.map(({ pointsDelta }) => pointsDelta).sort((a, b) => a - b)).toEqual([-4, 6]);
  });
});
