import { prisma } from '@/server/db/client';
import { requireTenantContext, type AuthenticatedUser } from '@/server/tenancy/context';
import {
  buildMenuEngineeringReport,
  type MenuEngineeringItemInput,
  type MenuEngineeringReport,
} from '@/lib/menu-engineering';

/**
 * Computes the INTERNAL Menu Engineering Matrix (Stars / Plowhorses / Puzzles / Dogs)
 * for a single restaurant from real database items, internal costs, confirmed orders,
 * or item views. Never fabricates cost or demand, and NEVER leaves NORIVA to ad networks.
 */
export async function getInternalMenuEngineeringReport(
  user: AuthenticatedUser,
  businessId: string,
  windowDays = 30,
): Promise<{ currency: string; report: MenuEngineeringReport }> {
  const scope = await requireTenantContext(user, businessId, 'VIEWER');
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  const [business, items, itemViewGroups, confirmedOrders] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: scope.businessId },
      select: { currency: true },
    }),
    prisma.menuItem.findMany({
      where: { businessId: scope.businessId },
      select: {
        id: true,
        itemCode: true,
        nameAr: true,
        nameEn: true,
        priceMinor: true,
        costMinor: true,
        category: { select: { nameAr: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { itemCode: 'asc' }],
      take: 300,
    }),
    prisma.analyticsEvent.groupBy({
      by: ['targetKey'],
      where: {
        businessId: scope.businessId,
        eventType: 'item_view',
        createdAt: { gte: since },
        targetKey: { not: null },
      },
      _count: { _all: true },
    }),
    prisma.customerOrder.findMany({
      where: {
        businessId: scope.businessId,
        status: { in: ['CONFIRMED', 'COMPLETED'] },
        createdAt: { gte: since },
      },
      select: { items: true },
      take: 500,
    }),
  ]);

  const orderQtyByCode = new Map<string, number>();
  for (const order of confirmedOrders) {
    if (!Array.isArray(order.items)) continue;
    for (const raw of order.items) {
      if (!raw || typeof raw !== 'object') continue;
      const line = raw as Record<string, unknown>;
      const code = typeof line.code === 'string' ? line.code : typeof line.id === 'string' ? line.id : null;
      const qty = typeof line.quantity === 'number' && line.quantity > 0 ? line.quantity : 1;
      if (code) orderQtyByCode.set(code, (orderQtyByCode.get(code) ?? 0) + qty);
    }
  }

  const viewsByCode = new Map<string, number>();
  for (const group of itemViewGroups) {
    if (group.targetKey) viewsByCode.set(group.targetKey, group._count._all);
  }

  const hasOrderData = orderQtyByCode.size > 0;
  const hasViewData = !hasOrderData && viewsByCode.size > 0;

  const inputs: MenuEngineeringItemInput[] = items.map((item) => {
    const demandCount = hasOrderData
      ? (orderQtyByCode.get(item.itemCode) ?? 0)
      : hasViewData
        ? (viewsByCode.get(item.itemCode) ?? 0)
        : 0;
    return {
      itemId: item.id,
      code: item.itemCode,
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      categoryNameAr: item.category.nameAr,
      priceMinor: item.priceMinor,
      costMinor: item.costMinor,
      demandCount,
      demandBasis: hasOrderData ? 'orders' : hasViewData ? 'views' : 'none',
    };
  });

  return {
    currency: business.currency,
    report: buildMenuEngineeringReport(inputs),
  };
}
