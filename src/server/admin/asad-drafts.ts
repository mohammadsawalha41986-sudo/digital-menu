import { normalizeSearchText } from '@/lib/search-text';
import { prisma } from '@/server/db/client';
import { requireTenantContext, TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { recordAudit } from '@/server/audit/log';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';

const dishes = [
  {
    itemCode: 'ASAD-FRIED-HALF-RICE',
    nameAr: 'نصف دجاج بخاري مقلي مع الأرز',
    nameEn: 'Half fried Bukhari chicken with rice',
    descriptionAr: 'نصف دجاجة مقلية تقدم مع الأرز البخاري.',
    descriptionEn: 'Half a fried chicken served with Bukhari rice.',
  },
  {
    itemCode: 'ASAD-SALEEQ-CHICKEN',
    nameAr: 'سليق بالدجاج',
    nameEn: 'Chicken saleeq',
    descriptionAr: 'أرز السليق يقدم مع الدجاج.',
    descriptionEn: 'Traditional saleeq rice served with chicken.',
  },
  {
    itemCode: 'ASAD-RED-JAREESH',
    nameAr: 'جريش أحمر',
    nameEn: 'Red jareesh',
    descriptionAr: 'جريش أحمر على الطريقة الشعبية.',
    descriptionEn: 'Traditional red jareesh.',
  },
  {
    itemCode: 'ASAD-WHITE-JAREESH',
    nameAr: 'جريش أبيض',
    nameEn: 'White jareesh',
    descriptionAr: 'جريش أبيض على الطريقة الشعبية.',
    descriptionEn: 'Traditional white jareesh.',
  },
  {
    itemCode: 'ASAD-BROASTED-RICE',
    nameAr: 'دجاج بروستد مع الأرز',
    nameEn: 'Broasted chicken with rice',
    descriptionAr: 'دجاج بروستد يقدم مع الأرز.',
    descriptionEn: 'Broasted chicken served with rice.',
  },
];

export async function createAsadDrafts(user: AuthenticatedUser, businessId: string) {
  const context = await requireTenantContext(user, businessId, 'EDITOR');
  const business = await prisma.business.findUnique({
    where: { id: context.businessId },
    select: { publicId: true, currency: true },
  });

  if (business?.publicId !== ASAD_MENU_ID) throw new TenantAccessError();

  const result = await prisma.$transaction(async (tx) => {
    const menu = await tx.menu.upsert({
      where: { businessId_key: { businessId, key: 'asad-classics-draft' } },
      create: {
        businessId,
        key: 'asad-classics-draft',
        titleAr: 'شعبيات أسد',
        titleEn: 'Asad classics',
        status: 'DRAFT',
      },
      update: {},
    });

    if (menu.status !== 'DRAFT') return { menuId: menu.id, count: 0 };
    const category = await tx.menuCategory.upsert({
      where: { menuId_key: { menuId: menu.id, key: 'asad-classics' } },
      create: {
        businessId,
        menuId: menu.id,
        key: 'asad-classics',
        nameAr: 'جديدنا – شعبيات أسد',
        nameEn: 'New · Asad classics',
      },
      update: {},
    });

    const existing = await tx.menuItem.findMany({
      where: { businessId },
      select: { nameAr: true, nameEn: true },
    });
    const names = new Set(existing.flatMap((item) => [item.nameAr, item.nameEn ?? '']).map(normalizeSearchText));
    const { count } = await tx.menuItem.createMany({
      skipDuplicates: true,
      data: dishes.flatMap((dish, sortOrder) => {
        if (names.has(normalizeSearchText(dish.nameAr)) || names.has(normalizeSearchText(dish.nameEn))) return [];
        return [{
          ...dish,
          businessId,
          categoryId: category.id,
          sortOrder,
          currency: business.currency,
          availability: 'HIDDEN' as const,
          tags: ['new', 'asad-classics'],
        }];
      }),
    });

    return { menuId: menu.id, count };
  });

  if (result.count > 0) {
    await recordAudit({
      action: 'menu.updated',
      entity: 'menu',
      entityId: result.menuId,
      businessId,
      userId: user.id,
      metadata: { event: 'asad_classics_drafts_created', count: result.count },
    });
  }
  return result.count;
}
