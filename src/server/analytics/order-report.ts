import { CONFIRMED_ORDER_STATUSES } from '@/lib/order-status';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db/client';
import { requireTenantContext, type AuthenticatedUser } from '@/server/tenancy/context';
import { rangeStart, type TimeRange } from './report';

export async function buildOrderReport(user: AuthenticatedUser, businessId: string, range: TimeRange, now = new Date()) {
  const context = await requireTenantContext(user, businessId, 'VIEWER');
  const start = rangeStart(range, now);
  const where = {
    businessId: context.businessId,
    createdAt: { lt: now, ...(start ? { gte: start } : {}) },
  };
  const confirmed = { ...where, status: { in: CONFIRMED_ORDER_STATUSES } };

  const [confirmedByCurrency, cancelledCount, bestSellers, previousConfirmed, visits, returningCustomers] = await Promise.all([
    prisma.customerOrder.groupBy({
      by: ['currency'],
      where: confirmed,
      _count: { _all: true },
      _sum: { totalMinor: true },
      orderBy: { currency: 'asc' },
    }),
    prisma.customerOrder.count({ where: { ...where, status: 'CANCELLED' } }),
    prisma.customerOrderItem.groupBy({
      by: ['itemCode'],
      where: { businessId: context.businessId, order: confirmed },
      _sum: { quantity: true },
      orderBy: [{ _sum: { quantity: 'desc' } }, { itemCode: 'asc' }],
      take: 10,
    }),
    start ? prisma.customerOrder.count({
      where: {
        ...confirmed,
        createdAt: {
          gte: new Date(start.getTime() - (now.getTime() - start.getTime())),
          lt: start,
        },
      },
    }) : null,
    prisma.analyticsEvent.count({ where: { ...where, eventType: { in: ['profile_view', 'branch_view'] } } }),
    prisma.$queryRaw<{ count: number }[]>`
      SELECT CAST(count(*) AS integer) AS count
      FROM (
        SELECT "customerId"
        FROM customer_orders
        WHERE "businessId" = ${context.businessId}
          AND "customerId" IS NOT NULL
          AND status IN (${Prisma.join(CONFIRMED_ORDER_STATUSES.map((status) => Prisma.sql`${status}::"CustomerOrderStatus"`))})
          AND "createdAt" < ${now}
        GROUP BY "customerId"
        HAVING count(*) > 1
          ${start ? Prisma.sql`AND max("createdAt") >= ${start}` : Prisma.empty}
      ) AS returning_customers
    `,
  ]);

  const confirmedCount = confirmedByCurrency.reduce((sum, row) => sum + row._count._all, 0);
  return {
    confirmedCount,
    cancelledCount,
    orderToVisitRate: visits > 0 ? confirmedCount / visits : null,
    returningCustomers: returningCustomers[0]?.count ?? 0,
    previousConfirmed,
    currencies: confirmedByCurrency.map((row) => ({
      currency: row.currency,
      totalMinor: row._sum.totalMinor ?? 0,
      averageMinor: Math.round((row._sum.totalMinor ?? 0) / row._count._all),
    })),
    bestSellers: bestSellers.map((row) => ({ key: row.itemCode, count: row._sum.quantity ?? 0 })),
  };
}
