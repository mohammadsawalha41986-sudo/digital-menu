
import { AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { listRecentOrders } from '@/server/customers/admin';
import { TenantAccessError } from '@/server/tenancy/context';
import { prisma } from '@/server/db/client';
import { ASAD_MENU_ID } from '@/templates/street-food/sabah/asad-sections';
import { ORDER_STATUS_LABELS } from '@/lib/order-status';
import type { CustomerOrderStatus } from '@/generated/prisma/enums';
import { OrderTable } from '../customers/order-table';

export default async function OrdersPage({ params, searchParams }: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ businessId }, query, user] = await Promise.all([params, searchParams, requireUser()]);
  const status = typeof query.status === 'string' && Object.hasOwn(ORDER_STATUS_LABELS, query.status)
    ? query.status as CustomerOrderStatus : undefined;
  const orders = await listRecentOrders(user, businessId, status).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const business = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { publicId: true } });
  const asad = business.publicId === ASAD_MENU_ID;
  const statuses = Object.keys(ORDER_STATUS_LABELS) as CustomerOrderStatus[];
  const filters = [{ status: undefined, label: 'الكل · All' }, ...statuses.map((status) => ({ status, label: ORDER_STATUS_LABELS[status] }))];
  const base = `/admin/businesses/${businessId}/orders`;

  return (
    <div lang="ar" dir="rtl">
      <h1 className="admin__title"><AdminText ar={"الطلبات"} en={"Orders"} both={"الطلبات · Orders"} /></h1>
      <AdminAttributes><nav className="admin__actions" aria-label="Order status filter">
        {filters.map((filter) => (
          <Link key={filter.label} className="admin__button admin__button--secondary"
            href={filter.status ? `${base}?status=${filter.status}` : base}
            aria-current={status === filter.status ? 'page' : undefined}>
            {filter.label}
          </Link>
        ))}
      </nav></AdminAttributes>
      {orders.length > 0 ? <OrderTable businessId={businessId} orders={orders} asad={asad} /> : <p><AdminText ar={"لا توجد طلبات لهذه الحالة."} en={"No orders in this view."} both={"لا توجد طلبات لهذه الحالة. · No orders in this view."} /></p>}
    </div>
  );
}
