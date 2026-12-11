import { prisma } from '@/server/db/client';
import { requireTenantContext, TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { FOOD_BUSINESS_TYPES } from '@/server/admin/validation';
import type { StorefrontConfig } from '@/templates/street-food/sabah/storefront-config';

export async function saveStorefrontConfig(user: AuthenticatedUser, businessId: string, config: StorefrontConfig) {
  const context = await requireTenantContext(user, businessId, 'MANAGER');
  const business = await prisma.business.findFirst({
    where: { id: context.businessId, type: { in: [...FOOD_BUSINESS_TYPES] } },
    select: { id: true, publicId: true },
  });
  if (!business) throw new TenantAccessError();

  await prisma.$transaction([
    prisma.brandTheme.upsert({
      where: { businessId: business.id },
      create: { businessId: business.id, storefrontConfig: config },
      update: { storefrontConfig: config },
    }),
    prisma.auditLog.create({
      data: {
        businessId: business.id,
        userId: user.id,
        action: 'brand.updated',
        entity: 'storefront_config',
        entityId: business.id,
        metadata: config,
      },
    }),
  ]);
  return business;
}
