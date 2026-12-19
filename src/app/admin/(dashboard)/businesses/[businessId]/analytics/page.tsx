
import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessForAdmin } from '@/server/admin/business-service';
import { TenantAccessError } from '@/server/tenancy/context';
import { TIME_RANGES, buildReport, type TimeRange } from '@/server/analytics/report';

import { buildOrderReport } from '@/server/analytics/order-report';
import { getInternalMenuEngineeringReport } from '@/server/analytics/menu-engineering';
import { formatMinorAsDecimal } from '@/lib/money';

export const dynamic = 'force-dynamic';

const RANGE_VALUES = TIME_RANGES.map((range) => range.value);

export default async function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { businessId } = await params;
  const query = await searchParams;
  const user = await requireUser();

  // The check itself: a restaurant the user cannot see is not found.
  await getBusinessForAdmin(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const requested = typeof query.range === 'string' ? query.range : '30d';
  const range: TimeRange = (RANGE_VALUES as string[]).includes(requested)
    ? (requested as TimeRange)
    : '30d';
  const windowDays = range === '7d' ? 7 : range === '90d' ? 90 : 30;

  const [report, orders, engineering] = await Promise.all([
    buildReport(user, businessId, range),
    buildOrderReport(user, businessId, range),
    getInternalMenuEngineeringReport(user, businessId, windowDays),
  ]);

  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"الإحصائيات"} en={"Analytics"} both={"Analytics"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"Counts of recorded events. No personal data is stored — visitors are counted with a salted hash that rotates daily and cannot be reversed or linked across businesses."} /></p>
        </div>
      </header>

      <AdminAttributes><nav className="admin__actions" aria-label="Time range">
        {TIME_RANGES.map((option) => (
          <Link
            key={option.value}
            href={`?range=${option.value}`}
            className={`admin__button ${range === option.value ? '' : 'admin__button--secondary'}`}
          >
            {option.label}
          </Link>
        ))}
      </nav></AdminAttributes>

      <section className="admin__panel" aria-labelledby="order-performance">
        <h2 id="order-performance"><AdminText ar={"الطلبات المؤكدة"} en={"Confirmed orders"} both={"Confirmed orders · الطلبات المؤكدة"} /></h2>
        <div className="admin__cards">
          <Metric label="Confirmed orders" value={orders.confirmedCount} />
          <Metric label="Cancelled orders" value={orders.cancelledCount} />
          <Metric label="Returning customers · العملاء العائدون" value={orders.returningCustomers} />
          {orders.orderToVisitRate !== null ? <Metric
            label="Confirmed orders per menu visit · الطلبات المؤكدة لكل زيارة"
            value={new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 }).format(orders.orderToVisitRate)}
          /> : null}
          {orders.previousConfirmed !== null ? <Metric label="Confirmed in previous period" value={orders.previousConfirmed} /> : null}
        </div>
        {orders.currencies.length > 0 ? (
          <table className="admin__table">
            <caption><AdminLabel value={"Confirmed order value by currency"} /></caption>
            <thead><tr><th scope="col"><AdminLabel value={"Currency"} /></th><th scope="col"><AdminLabel value={"Total"} /></th><th scope="col"><AdminLabel value={"Average order"} /></th></tr></thead>
            <tbody>
              {orders.currencies.map(({ currency, totalMinor, averageMinor }) => (
                <tr key={currency}>
                  <th scope="row">{currency}</th>
                  <td>{formatMinorAsDecimal(totalMinor, currency)}</td>
                  <td>{formatMinorAsDecimal(averageMinor, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>
      {orders.bestSellers.length > 0 ? <Breakdown title="Best sellers by confirmed quantity" rows={orders.bestSellers} /> : null}

      {/* Internal-only Menu Engineering Matrix (§13): NEVER exported to ad networks */}
      <section className="admin__panel" aria-labelledby="menu-engineering-title" data-menu-engineering="">
        <h2 id="menu-engineering-title" className="admin__panel-title"><AdminText ar={"هندسة المنيو الداخلية"} en={"Internal Menu Engineering (Stars / Plowhorses / Puzzles / Dogs)"} both={"هندسة المنيو الداخلية · Internal Menu Engineering (Stars / Plowhorses / Puzzles / Dogs)"} /></h2>
        <p className="admin__hint"><AdminLabel value={"تصنيف داخلي بحت بناءً على التكلفة الفعلية وهامش المساهمة والطلب الداخلي — لا يُرسل أبداً إلى منصات الإعلانات."} /></p>
        <div className="admin__cards">
          <Metric label="⭐ Stars · نجوم المنيو" value={engineering.report.summary.stars} />
          <Metric label="🐎 Plowhorses · عالية الطلب" value={engineering.report.summary.plowhorses} />
          <Metric label="🧩 Puzzles · عالية الربحية" value={engineering.report.summary.puzzles} />
          <Metric label="⚠️ Dogs · مراجعة التكلفة/العرض" value={engineering.report.summary.dogs} />
          <Metric label="بيانات غير مكتملة · Unclassified" value={engineering.report.summary.unclassifiedItems} />
        </div>
        {engineering.report.summary.classifiedItems > 0 ? (
          <div className="admin__table-scroll" style={{ marginTop: '0.75rem' }}>
            <table className="admin__table">
              <thead>
                <tr>
                  <th><AdminLabel value={"الصنف"} /></th>
                  <th><AdminLabel value={"القسم"} /></th>
                  <th><AdminLabel value={"السعر"} /></th>
                  <th><AdminLabel value={"هامش المساهمة"} /></th>
                  <th><AdminLabel value={"التصنيف"} /></th>
                  <th><AdminLabel value={"التوصية التشغيلية"} /></th>
                </tr>
              </thead>
              <tbody>
                {engineering.report.items
                  .filter((item) => item.quadrant !== 'UNCLASSIFIED')
                  .slice(0, 20)
                  .map((item) => (
                    <tr key={item.itemId}>
                      <td><strong>{item.nameAr}</strong></td>
                      <td>{item.categoryNameAr}</td>
                      <td>{item.priceMinor !== null ? `${formatMinorAsDecimal(item.priceMinor, engineering.currency)} ${engineering.currency}` : '—'}</td>
                      <td>
                        {item.contributionMarginMinor !== null
                          ? `${formatMinorAsDecimal(item.contributionMarginMinor, engineering.currency)} ${engineering.currency} (${item.marginPercent}%)`
                          : '—'}
                      </td>
                      <td><code>{item.quadrant}</code></td>
                      <td>{item.actionAr}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="admin__hint" style={{ marginTop: '0.5rem' }}><AdminLabel value={"لتفعيل التصنيف التلقائي، أدخل التكلفة الفعلية للأصناف من صفحة تسعير القنوات عند توفر طلبات أو مشاهدات فعلية خلال الفترة."} /></p>
        )}
      </section>

      {report.empty ? (
        <section className="admin__panel">
          <p className="admin__empty"><AdminLabel value={"Nothing recorded in this period. Figures appear here once the profile is visited — they are never estimated."} /></p>
        </section>
      ) : (
        <>
          <AdminAttributes><section className="admin__cards" aria-label="Overview">
            <Metric label="Profile views" value={report.profileViews} />
            <Metric label="Unique visitors (daily)" value={report.uniqueVisitors} />
            <Metric label="QR scans" value={report.qrScans} />
            <Metric label="Total events" value={report.totalEvents} />
          </section></AdminAttributes>

          <div className="admin__cards">
            <Breakdown title="Events" rows={report.byEventType.map((r) => ({ key: r.eventType, count: r.count }))} />
            <Breakdown title="Top items" rows={report.topItems} />
            <Breakdown title="Top categories" rows={report.topCategories} />
            <Breakdown title="Devices" rows={report.byDevice.map((r) => ({ key: r.device, count: r.count }))} />
            <Breakdown title="Languages" rows={report.byLocale.map((r) => ({ key: r.locale, count: r.count }))} />
          </div>
        </>
      )}
    </>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="admin__card">
      <span className="admin__metric">{value}</span>
      <span className="admin__metric-label">{label}</span>
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: { key: string; count: number }[] }) {
  return (
    <div className="admin__panel">
      <h2 className="admin__panel-title">{title}</h2>
      {rows.length === 0 ? (
        <p className="admin__empty"><AdminLabel value={"Nothing recorded."} /></p>
      ) : (
        <table className="admin__table">
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td>{row.key || '—'}</td>
                <td className="admin__numeric">{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
