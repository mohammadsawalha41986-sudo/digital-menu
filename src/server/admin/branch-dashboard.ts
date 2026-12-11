import { prisma } from '@/server/db/client';

export async function getBranchDashboard(businessId: string, branchKey: string) {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const [visits, orderTotals] = await Promise.all([
    prisma.analyticsEvent.count({
      where: { businessId, branchKey: branchKey, eventType: 'branch_view', createdAt: { gte: since } },
    }),
    prisma.customerOrder.aggregate({
      where: { businessId, branchKey: branchKey, createdAt: { gte: since }, status: { not: 'CANCELLED' } },
      _count: true, _sum: { totalMinor: true },
    }),
  ]);
  return { visits, orderTotals };
}
