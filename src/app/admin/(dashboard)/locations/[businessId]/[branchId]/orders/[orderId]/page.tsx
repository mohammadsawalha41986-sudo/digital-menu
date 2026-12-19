
import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import { notFound } from 'next/navigation';
import { prisma } from '@/server/db/client';
import { requireUser } from '@/server/auth/current-user';
import { requireBranchContext, TenantAccessError } from '@/server/tenancy/context';
import { formatMinorAsDecimal } from '@/lib/money';
import { parseLatLng, mapLink } from '@/lib/delivery';
import { PrintOrder } from '../order-alerts';

export default async function OrderReceipt({ params }: { params: Promise<{ businessId: string; branchId: string; orderId: string }> }) {
  const [{ businessId, branchId, orderId }, user] = await Promise.all([params, requireUser()]);
  await requireBranchContext(user, businessId, branchId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const branch = await prisma.branch.findFirstOrThrow({ where: { id: branchId, businessId }, select: { key: true, nameAr: true } });
  const order = await prisma.customerOrder.findFirst({
    where: { id: orderId, businessId, branchKey: branch.key }, include: { items: true },
  });
  if (!order) notFound();
  const history = order.customerId ? await prisma.customerOrder.findMany({
    where: { businessId, branchKey: branch.key, customerId: order.customerId, id: { not: order.id } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 10,
    select: { id: true, createdAt: true, totalMinor: true, currency: true },
  }) : [];
  const details = order.fulfillment as {
    address?: string; apartment?: string; notes?: string; taxMinor?: number; discountMinor?: number;
    payment?: string; location?: { lat: number; lng: number };
  } | null;
  const point = details?.location ? parseLatLng(`${details.location.lat},${details.location.lng}`) : null;
  const money = (amount: number) => `${formatMinorAsDecimal(amount, order.currency)} ${order.currency}`;
  return <article className="admin__panel branch-order-receipt">
    <h1><AdminText ar={"إيصال الطلب"} en={"Order receipt"} both={"إيصال الطلب · Order receipt"} /></h1><p>{branch.nameAr} · {order.id}</p>
    <p>{order.createdAt.toISOString()} · {order.orderType} · {order.customerName} · {order.customerPhone}</p>
    {order.tableNumber && <p><AdminLabel value={"الطاولة · Table: "} />{order.tableNumber}</p>}
    {details?.address && <p>{details.address} {details.apartment}</p>}
    {point && <a href={mapLink(point)} rel="noreferrer"><AdminText ar={"موقع التوصيل"} en={"Delivery location"} both={"موقع التوصيل · Delivery location"} /></a>}
    {details?.notes && <p><AdminLabel value={"ملاحظات · Notes: "} />{details.notes}</p>}
    {details?.payment && <p><AdminLabel value={"الدفع عند الاستلام · Payment on receipt: "} />{details.payment === 'CASH' ? <AdminLabel value={"نقدًا · Cash"} /> : <AdminLabel value={"بطاقة · Card"} />}</p>}
    <table className="admin__table">
      <thead><tr><th><AdminText ar={"الصنف"} en={"Item"} both={"الصنف · Item"} /></th><th><AdminText ar={"الكمية"} en={"Quantity"} both={"الكمية · Quantity"} /></th><th><AdminText ar={"المبلغ"} en={"Amount"} both={"المبلغ · Amount"} /></th></tr></thead>
      <tbody>{order.items.map((item) => <tr key={item.id}><td>{item.nameAr}
        {Array.isArray(item.selections) && item.selections.length > 0 && <ul>
          {(item.selections as { nameAr: string; options: { nameAr: string; quantity: number }[] }[]).map((group, index) => (
            <li key={index}>{group.nameAr}: {group.options.map(({ nameAr, quantity }) => `${nameAr} × ${quantity}`).join('، ')}</li>
          ))}
        </ul>}
        {item.notes && <p>{item.notes}</p>}
      </td><td>{item.quantity}</td><td>{money(item.lineTotalMinor)}</td></tr>)}</tbody>
    </table>
    <p><AdminLabel value={"الأصناف بعد الخصم · Items after discounts: "} />{money(order.subtotalMinor)}</p>
    {details?.discountMinor != null && <p><AdminLabel value={"الخصومات · Discounts: "} />{money(details.discountMinor)}</p>}
    <p><AdminLabel value={"التوصيل · Delivery: "} />{money(order.deliveryFeeMinor)}</p>
    {details?.taxMinor != null && <p><AdminLabel value={"ضريبة مشمولة · Included tax: "} />{money(details.taxMinor)}</p>}
    <strong><AdminLabel value={"الإجمالي · Total: "} />{money(order.totalMinor)}</strong>
    <div className="admin__actions"><PrintOrder /></div>
    {history.length > 0 && <section className="branch-order-history">
      <h2><AdminText ar={"طلبات العميل السابقة في الفرع"} en={"Customer order history for this branch"} both={"طلبات العميل السابقة في الفرع · Customer order history for this branch"} /></h2>
      <ul>{history.map((entry) => <li key={entry.id}><a href={`/admin/locations/${businessId}/${branchId}/orders/${entry.id}`}>
        {entry.createdAt.toISOString().slice(0, 10)} · {formatMinorAsDecimal(entry.totalMinor, entry.currency)} {entry.currency}
      </a></li>)}</ul>
    </section>}
  </article>;
}
