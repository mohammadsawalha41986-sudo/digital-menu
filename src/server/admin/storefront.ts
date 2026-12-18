import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db/client';
import { requireTenantContext, TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { FOOD_BUSINESS_TYPES } from '@/server/admin/validation';
import { readStorefrontConfig, type StorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

export async function saveStorefrontConfig(
  user: AuthenticatedUser,
  businessId: string,
  config: Partial<StorefrontConfig>,
) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  const business = await prisma.business.findFirst({
    where: { id: context.businessId, type: { in: [...FOOD_BUSINESS_TYPES] } },
    select: { id: true, publicId: true, brandTheme: { select: { storefrontConfig: true } } },
  });
  if (!business) throw new TenantAccessError();

  const existing = readStorefrontConfig(business.brandTheme?.storefrontConfig);
  const merged = readStorefrontConfig({ ...existing, ...config });
  const jsonValue = merged as unknown as Prisma.InputJsonValue;

  await prisma.$transaction([
    prisma.brandTheme.upsert({
      where: { businessId: business.id },
      create: { businessId: business.id, storefrontConfig: jsonValue },
      update: { storefrontConfig: jsonValue },
    }),
    prisma.auditLog.create({
      data: {
        businessId: business.id,
        userId: user.id,
        action: 'brand.updated',
        entity: 'storefront_config',
        entityId: business.id,
        metadata: jsonValue,
      },
    }),
  ]);
  return business;
}
