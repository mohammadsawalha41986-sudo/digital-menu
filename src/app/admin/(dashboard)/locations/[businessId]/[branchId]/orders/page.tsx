
import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/server/db/client';
import { requireUser } from '@/server/auth/current-user';
import { requireBranchContext, roleAtLeast, TenantAccessError } from '@/server/tenancy/context';
import { nextOrderStatuses, ORDER_STATUS_LABELS } from '@/lib/order-status';
import { formatMinorAsDecimal } from '@/lib/money';
import { assignBranchCourier, updateDirectOrderStatus } from '@/server/admin/direct-orders';
import { ActionForm, SelectField, TextField } from '../../../../components';
import { OrderAlerts } from './order-alerts';

export default async function BranchOrders({ params }: { params: Promise<{ businessId: string; branchId: string }> }) {
  const [{ businessId, branchId }, user] = await Promise.all([params, requireUser()]);
  const context = await requireBranchContext(user, businessId, branchId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const branch = await prisma.branch.findFirstOrThrow({ where: { id: context.branchId, businessId: context.businessId },
    select: { key: true, nameAr: true, business: { select: { currency: true } } } });
  const scope = { businessId: context.businessId, branchKey: branch.key };
  const [orders, totals, members] = await Promise.all([
    prisma.customerOrder.findMany({
      where: scope, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 50,
      select: { id: true, status: true, orderType: true, currency: true, totalMinor: true,
        createdAt: true, customerName: true, customerPhone: true, courierName: true },
    }),
    prisma.customerOrder.groupBy({ by: ['status'], where: scope, _count: true, _sum: { totalMinor: true, deliveryFeeMinor: true } }),
    prisma.branchMembership.findMany({ where: { branchId: context.branchId, user: { isActive: true } },
      select: { user: { select: { id: true, name: true } } }, orderBy: { userId: 'asc' } }),
  ]);
  const canManage = roleAtLeast(context.role, 'MANAGER');
  const recent = orders[0]?.id ?? null;
  const completed = totals.find(({ status }) => status === 'COMPLETED');
  const currency = branch.business.currency;
  return <>
    <Link href={`/admin/locations/${businessId}/${branchId}`}><AdminText ar={"إدارة الفرع"} en={"Branch workspace"} both={"إدارة الفرع · Branch workspace"} /></Link>
    <h1><AdminLabel value={"طلبات الفرع · Branch orders — "} />{branch.nameAr}</h1>
    <OrderAlerts latest={recent} />
    <section className="admin__panel">
      <h2><AdminText ar={"تقرير الفرع"} en={"Branch report"} both={"تقرير الفرع · Branch report"} /></h2>
      <p>{totals.reduce((sum, row) => sum + row._count, 0)}<AdminLabel value={" طلبات · Orders"} /></p>
      <p><AdminLabel value={"مبيعات مكتملة · Completed sales: "} />{formatMinorAsDecimal(completed?._sum.totalMinor ?? 0, currency)} {currency}</p>
      <p><AdminLabel value={"رسوم التوصيل المكتملة · Completed delivery fees: "} />{formatMinorAsDecimal(completed?._sum.deliveryFeeMinor ?? 0, currency)} {currency}</p>
      <ul>{totals.map(({ status, _count }) => <li key={status}>{ORDER_STATUS_LABELS[status]} · {_count}</li>)}</ul>
    </section>
    <h2><AdminText ar={"آخر 50 طلبًا"} en={"Latest 50 orders"} both={"آخر 50 طلبًا · Latest 50 orders"} /></h2>
    {orders.map((order) => {
      const next = nextOrderStatuses(order.status, order.orderType, true);
      const base = `/admin/locations/${businessId}/${branchId}/orders/${order.id}`;
      return <article key={order.id} className="admin__panel">
        <h3>{order.customerName ?? 'طلب · Order'} · {formatMinorAsDecimal(order.totalMinor, order.currency)} {order.currency}</h3>
        <p>{ORDER_STATUS_LABELS[order.status]} · {order.orderType} · <time>{order.createdAt.toISOString()}</time></p>
        <p>{order.customerPhone} {order.courierName && `· المندوب · Courier: ${order.courierName}`}</p>
        <Link href={base}><AdminText ar={"تفاصيل الطلب والطباعة"} en={"Order details and print"} both={"تفاصيل الطلب والطباعة · Order details and print"} /></Link>
        {canManage && next.length > 0 && <ActionForm action={updateDirectOrderStatus.bind(null, businessId, branchId, order.id)}
          submitLabel="تحديث الحالة · Update status">
          <SelectField name="status" label="الحالة التالية · Next status" options={next.map((value) => ({
            value, label: ORDER_STATUS_LABELS[value],
          }))} />
        </ActionForm>}
        {canManage && order.orderType === 'delivery' && ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'].includes(order.status) && members.length > 0 && (
          <ActionForm action={assignBranchCourier.bind(null, businessId, branchId, order.id)} submitLabel="تعيين مندوب · Assign courier">
            <SelectField name="courier" label="مندوب الفرع · Branch courier" options={members.map(({ user }) => ({ value: user.id, label: user.name }))} />
            <TextField name="phone" label="هاتف المندوب (اختياري) · Courier phone (optional)" />
          </ActionForm>
        )}
      </article>;
    })}
  </>;
}
