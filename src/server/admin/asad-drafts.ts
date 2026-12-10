import { normalizeSearchText } from '@/lib/search-text';
import { prisma } from '@/server/db/client';
import { requireTenantContext, TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { recordAudit } from '@/server/audit/log';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';

const dishes = [
  {
    itemCode: 'ASAD-FRIED-HALF-RICE',
    nameAr: 'الدجاج البخاري المقلي مع الأرز',
    nameEn: 'Fried Bukhari Chicken with Rice',
    descriptionAr: 'دجاج بخاري مقلي يقدم مع الأرز.',
    descriptionEn: 'Fried Bukhari chicken served with rice.',
    aliases: ['نصف دجاج بخاري مقلي مع الأرز', 'Half fried Bukhari chicken with rice'],
  },
  {
    itemCode: 'ASAD-SALEEQ-CHICKEN',
    nameAr: 'السليق بالدجاج',
    nameEn: 'Saleeg with Chicken',
    aliases: ['سليق بالدجاج', 'Chicken saleeq'],
    descriptionAr: 'أرز السليق يقدم مع الدجاج.',
    descriptionEn: 'Traditional saleeq rice served with chicken.',
  },
  {
    itemCode: 'ASAD-RED-JAREESH',
    nameAr: 'الجريش الأحمر',
    nameEn: 'Red Jareesh',
    aliases: ['جريش أحمر'],
    descriptionAr: 'جريش أحمر على الطريقة الشعبية.',
    descriptionEn: 'Traditional red jareesh.',
  },
  {
    itemCode: 'ASAD-WHITE-JAREESH',
    nameAr: 'الجريش الأبيض',
    nameEn: 'White Jareesh',
    aliases: ['جريش أبيض'],
    descriptionAr: 'جريش أبيض على الطريقة الشعبية.',
    descriptionEn: 'Traditional white jareesh.',
  },
  {
    itemCode: 'ASAD-BROASTED-RICE',
    nameAr: 'البروستد مع الأرز',
    nameEn: 'Broasted Chicken with Rice',
    aliases: ['دجاج بروستد مع الأرز'],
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
      data: dishes.flatMap(({ aliases, ...dish }, sortOrder) => {
        if ([dish.nameAr, dish.nameEn, ...aliases].some((name) => names.has(normalizeSearchText(name)))) return [];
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
