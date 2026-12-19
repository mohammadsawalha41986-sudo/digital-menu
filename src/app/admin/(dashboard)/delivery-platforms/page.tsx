
import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { requireUser } from '@/server/auth/current-user';
import { getCentralizedDeliveryPlatformsDashboard } from '@/server/channels/platforms';
import { CHANNEL_METADATA, SALES_CHANNELS } from '@/lib/channel-pricing';
import { formatMinorAsDecimal } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function CentralizedDeliveryPlatformsPage() {
  const user = await requireUser();
  const dashboard = await getCentralizedDeliveryPlatformsDashboard(user);
  const restaurants = dashboard.rows;

  const totalClicks = dashboard.totals.outboundClicks30d;
  const totalOrders = dashboard.totals.confirmedOrders30d;
  const totalEnabledPairs = restaurants.reduce((sum, r) => sum + r.enabledChannels.length, 0);

  return (
    <div lang="ar" dir="rtl" className="rws__content">
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"إدارة منصات التوصيل وقنوات البيع"} en={"Delivery Platforms Hub"} both={"إدارة منصات التوصيل وقنوات البيع · Delivery Platforms Hub"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"لوحة مركزية لإدارة جميع منصات التوصيل وقنوات البيع المباشر لجميع المطاعم والفروع المصرح لك بها، مع عزل كامل لبيانات كل مطعم وفرع وفصل تام بين النقرات الصادرة والطلبات الفعلية المؤكدة."} /></p>
        </div>
        <div className="admin__actions">
          <Link href="/admin/marketing" className="admin__button admin__button--secondary"><AdminLabel value={"مركز التسويق والتكاملات"} /></Link>
        </div>
      </header>

      <div className="v2-alert v2-alert--info">
        <strong><AdminLabel value={"تنبيه الدقة والمصداقية:"} /></strong><AdminLabel value={" النقرات الصادرة على روابط منصات التوصيل (Outbound Clicks) تُسجَّل بشكل مستقل تماماً عن الطلبات المؤكدة والإيرادات الفعلية (Confirmed Orders & Actual Revenue). لا يتم احتساب أي نقرة كطلب مؤكد أو إيراد تقديري."} /></div>

      <AdminAttributes><section className="admin__cards" aria-label="ملخص منصات التوصيل">
        <div className="admin__card">
          <span className="admin__metric">{restaurants.length}</span>
          <span className="admin__metric-label"><AdminText ar={"المطاعم المتاحة"} en={"Restaurants"} both={"المطاعم المتاحة · Restaurants"} /></span>
        </div>
        <div className="admin__card">
          <span className="admin__metric">{SALES_CHANNELS.length}+</span>
          <span className="admin__metric-label"><AdminLabel value={"المنصات المدعومة + المخصصة"} /></span>
        </div>
        <div className="admin__card">
          <span className="admin__metric">{totalEnabledPairs}</span>
          <span className="admin__metric-label"><AdminText ar={"قنوات مفعّلة"} en={"Active Channels"} both={"قنوات مفعّلة · Active Channels"} /></span>
        </div>
        <div className="admin__card">
          <span className="admin__metric">{totalClicks}</span>
          <span className="admin__metric-label"><AdminText ar={"نقرات صادرة (30 يوم)"} en={"Outbound Clicks"} both={"نقرات صادرة (30 يوم) · Outbound Clicks"} /></span>
        </div>
        <div className="admin__card">
          <span className="admin__metric">{totalOrders}</span>
          <span className="admin__metric-label"><AdminText ar={"طلبات مباشرة مؤكدة (30 يوم)"} en={"Confirmed Orders"} both={"طلبات مباشرة مؤكدة (30 يوم) · Confirmed Orders"} /></span>
        </div>
      </section></AdminAttributes>

      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminLabel value={"المنصات والقنوات المدعومة ("} />{SALES_CHANNELS.length}<AdminLabel value={" + منصات مخصصة)"} /></h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {SALES_CHANNELS.map((ch) => {
            const meta = CHANNEL_METADATA[ch];
            return (
              <span
                key={ch}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.3rem 0.7rem',
                  borderRadius: '999px',
                  backgroundColor: meta.brandBg,
                  color: meta.brandFg,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                }}
              >
                <span>{meta.shortMark}</span>
                <span>{meta.nameAr} · {meta.nameEn}</span>
              </span>
            );
          })}
        </div>
      </section>

      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"المطاعم والفروع"} en={"Multi-Restaurant Channel Overview"} both={"المطاعم والفروع · Multi-Restaurant Channel Overview"} /></h2>
        <div className="admin__table-scroll">
          <table className="admin__table">
            <thead>
              <tr>
                <th><AdminLabel value={"المطعم"} /></th>
                <th><AdminLabel value={"الفروع"} /></th>
                <th><AdminLabel value={"المنصات المفعّلة"} /></th>
                <th><AdminLabel value={"النقرات الصادرة (30 يوم)"} /></th>
                <th><AdminLabel value={"الطلبات المؤكدة (30 يوم)"} /></th>
                <th><AdminLabel value={"الإيراد الفعلي المؤكد"} /></th>
                <th><AdminLabel value={"الإدارة"} /></th>
              </tr>
            </thead>
            <tbody>
              {restaurants.map((biz) => (
                <tr key={biz.businessId}>
                  <td>
                    <strong>{biz.nameAr}</strong>
                    {biz.nameEn ? <div style={{ fontSize: '0.75rem', color: '#4b5563' }}>{biz.nameEn}</div> : null}
                  </td>
                  <td className="admin__numeric">{biz.branchCount}</td>
                  <td>
                    {biz.enabledChannels.length > 0 ? (
                      biz.enabledChannels.join('، ')
                    ) : (
                      <span className="v2-badge"><AdminLabel value={"غير مفعّل بعد"} /></span>
                    )}
                  </td>
                  <td className="admin__numeric">{biz.outboundClicks30d}</td>
                  <td className="admin__numeric">{biz.confirmedOrders30d}</td>
                  <td className="admin__numeric">
                    {formatMinorAsDecimal(biz.actualRevenueMinor30d, biz.currency)} {biz.currency}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <Link href={`/admin/businesses/${biz.businessId}/channels`} className="admin__button"><AdminLabel value={"إدارة المنصات"} /></Link>
                      <Link href={`/admin/businesses/${biz.businessId}/channel-pricing`} className="admin__button admin__button--secondary"><AdminLabel value={"الأسعار والربحية"} /></Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
