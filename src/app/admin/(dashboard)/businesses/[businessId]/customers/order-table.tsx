
import { AdminText } from '@/app/admin/locale';
import type { CustomerDashboard } from '@/server/customers/admin';
import { whatsappChatLink } from '@/lib/customers';
import { formatMinorAsDecimal } from '@/lib/money';
import { OrderStatusSelect } from './customer-controls';
import './customers.css';

const TYPE_LABELS: Record<string, string> = {
  takeaway: 'سفري · Takeaway',
  dineIn: 'داخل المطعم · Dine in',
  delivery: 'توصيل · Delivery',
};

const dateTime = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
  timeZone: 'Asia/Riyadh',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

export function OrderTable({ businessId, orders, asad }: { businessId: string; orders: CustomerDashboard['recentOrders']; asad: boolean }) {
  return (
    <div className="admin__table-scroll">
      <table className="admin__table cu__orders">
        <thead>
          <tr>
            <th scope="col"><AdminText ar={"الوقت"} en={"Time"} both={"الوقت · Time"} /></th>
            <th scope="col"><AdminText ar={"العميل"} en={"Customer"} both={"العميل · Customer"} /></th>
            <th scope="col"><AdminText ar={"النوع"} en={"Type"} both={"النوع · Type"} /></th>
            <th scope="col"><AdminText ar={"الأصناف"} en={"Items"} both={"الأصناف · Items"} /></th>
            <th scope="col"><AdminText ar={"القيمة"} en={"Total"} both={"القيمة · Total"} /></th>
            <th scope="col"><AdminText ar={"الحالة"} en={"Status"} both={"الحالة · Status"} /></th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id} data-order-row={order.id} data-status={order.status}>
              <td>{dateTime.format(order.createdAt)}</td>
              <td>
                <span className="cu__who">{order.customerName ?? '—'}</span>
                {order.customerPhone ? (
                  <a className="cu__phone" dir="ltr" href={whatsappChatLink(order.customerPhone)} target="_blank" rel="noreferrer">
                    {`+${order.customerPhone}`}
                  </a>
                ) : null}
              </td>
              <td>
                {TYPE_LABELS[order.orderType] ?? order.orderType}
                {order.tableNumber ? ` · ${order.tableNumber}` : ''}
              </td>
              <td className="cu__items">{order.items.map((item) => `${item.nameAr} ×${item.quantity}`).join('، ')}</td>
              <td className="admin__numeric">{`${formatMinorAsDecimal(order.totalMinor, order.currency)} ${order.currency}`}</td>
              <td>
                <OrderStatusSelect businessId={businessId} orderId={order.id} status={order.status} orderType={order.orderType} asad={asad || order.tracked} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
