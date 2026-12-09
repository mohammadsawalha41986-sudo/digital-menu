import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';
import { prisma } from '@/server/db/client';
import { createAsadDrafts } from '@/server/admin/asad-drafts';
import { TenantAccessError } from '@/server/tenancy/context';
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
    expect(draft.categories.flatMap(({ items }) => items)).toHaveLength(4);
    expect(draft.categories.flatMap(({ items }) => items)).toEqual(
      expect.arrayContaining([expect.objectContaining({ availability: 'HIDDEN', priceMinor: null, calories: null })]),
    );
    expect(await prisma.menuItem.findUnique({ where: { id: existing.id } })).toEqual(existing);
  });
});
