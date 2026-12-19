
import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { requireUser } from '@/server/auth/current-user';
import { getCentralizedMarketingHub } from '@/server/marketing/integrations';
import { MARKETING_PROVIDER_META, isMarketingProvider } from '@/lib/marketing-integrations';
import { formatMinorAsDecimal } from '@/lib/money';

export const dynamic = 'force-dynamic';

export default async function CentralizedMarketingHubPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const query = await searchParams;
  const days = query.days === '7' ? 7 : query.days === '90' ? 90 : 30;
  const hub = await getCentralizedMarketingHub(user, days);

  const hasFinancialRows = hub.rows.some((row) => !row.nonFinancialMarketing);
  const hasNonFinancialRows = hub.rows.some((row) => row.nonFinancialMarketing);
  const money = (minor: number, currency = 'SAR') =>
    `${formatMinorAsDecimal(minor, currency)} ${currency}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"مركز التسويق والتكاملات الموحد"} en={"Centralized Marketing & Integrations Center"} both={"مركز التسويق والتكاملات الموحد · Centralized Marketing & Integrations Center"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"إدارة مستقلة للتتبع والتسويق (GA4, GTM, Google Ads, GSC, Meta, TikTok, Snapchat, Clarity, WhatsApp Business) ومقارنة الزيارات والتفاعل لجميع المطاعم دون ربطها بالطلبات أو الإيرادات."} /></p>
        </div>
        <div className="admin__actions">
          <Link
            href="/admin/marketing?days=7"
            className={`admin__button ${days === 7 ? '' : 'admin__button--secondary'}`}
          ><AdminLabel value={"7 أيام"} /></Link>
          <Link
            href="/admin/marketing?days=30"
            className={`admin__button ${days === 30 ? '' : 'admin__button--secondary'}`}
          ><AdminLabel value={"30 يوماً"} /></Link>
          <Link
            href="/admin/marketing?days=90"
            className={`admin__button ${days === 90 ? '' : 'admin__button--secondary'}`}
          ><AdminLabel value={"90 يوماً"} /></Link>
        </div>
      </header>

      <div className="v2-alert v2-alert--info">
        <strong><AdminLabel value={"مبدأ الشفافية التحليلية:"} /></strong><AdminLabel value={" يتم عزل بيانات وتكاملات كل مطعم وفرع بالكامل. لا تُحتسب النقرات الصادرة كطلبات مؤكدة، بيانات الطلبات والإيرادات للمطاعم ذات سياسة التسويق غير المالي مستبعدة من تقارير التسويق. تبقى السجلات التشغيلية دون تغيير."} /></div>

      {/* Global Aggregated KPIs */}
      <AdminAttributes><section className="v2-kpi-grid" aria-label="ملخص التسويق الموحد">
        <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"المطاعم والعلامات المُدارة"} /></div>
          <div className="v2-kpi__value">{hub.totals.businesses}</div>
          <div className="v2-kpi__sub">
            {hub.totals.enabledTrackers}<AdminLabel value={" تكامل مفعّل · "} />{hub.totals.verifiedTrackers}<AdminLabel value={" مُتحقق منه"} /></div>
        </div>
        <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"زيارات المنيو ("} />{days}<AdminLabel value={" يوم)"} /></div>
          <div className="v2-kpi__value">{hub.totals.menuVisits}</div>
          <div className="v2-kpi__sub"><AdminLabel value={"زيارات فعلية للقوائم العامة"} /></div>
        </div>
        <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"نقرات منصات التوصيل (صادرة)"} /></div>
          <div className="v2-kpi__value">{hub.totals.deliveryClicks}</div>
          <div className="v2-kpi__sub"><AdminLabel value={"نقرات واتساب: "} />{hub.totals.whatsappClicks}</div>
        </div>
        {hasFinancialRows && <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"الطلبات المباشرة المؤكدة "} />{hasNonFinancialRows ? <AdminLabel value={"(باستثناء المطاعم ذات التسويق غير المالي)"} /> : ''}</div>
          <div className="v2-kpi__value">{hub.totals.confirmedOrders}</div>
          <div className="v2-kpi__sub"><AdminLabel value={"الإيراد الفعلي: "} />{money(hub.totals.actualRevenueMinor)}</div>
        </div>}
        <div className="v2-kpi">
          <div className="v2-kpi__label">{hasNonFinancialRows ? <AdminLabel value={"الإنفاق الإعلاني الفعلي"} /> : <AdminLabel value={"الإنفاق الإعلاني الفعلي و ROAS"} />}</div>
          <div className="v2-kpi__value">
            {hub.totals.adSpendMinor > 0 ? money(hub.totals.adSpendMinor) : <AdminLabel value={"غير متوفر"} />}
          </div>
          {!hasNonFinancialRows && <div className="v2-kpi__sub">
            ROAS: {hub.totals.roas !== null ? `${hub.totals.roas}x` : <AdminLabel value={"يتطلب إنفاقاً وإيراداً فعلياً"} />}
          </div>}
        </div>
      </section></AdminAttributes>

      {/* Per-Restaurant Breakdown Table */}
      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"أداء التسويق والتكاملات حسب العلامة / المطعم"} en={"Brand Isolation Overview"} both={"أداء التسويق والتكاملات حسب العلامة / المطعم · Brand Isolation Overview"} /></h2>
        <div className="admin__table-scroll">
          <table className="admin__table">
            <thead>
              <tr>
                <th><AdminLabel value={"المطعم / العلامة"} /></th>
                <th><AdminLabel value={"الرابط العام"} /></th>
                <th><AdminLabel value={"التكاملات المفعّلة"} /></th>
                <th><AdminLabel value={"الزيارات"} /></th>
                <th>QR</th>
                <th><AdminLabel value={"مشاهدات الأصناف"} /></th>
                <th><AdminLabel value={"نقرات التوصيل"} /></th>
                <th><AdminLabel value={"واتساب / هاتف / خرائط"} /></th>
                {hasFinancialRows && <><th><AdminLabel value={"طلبات مؤكدة"} /></th>
                <th><AdminLabel value={"إيراد فعلي"} /></th>
                <th>ROAS</th></>}
                <th><AdminLabel value={"إدارة"} /></th>
              </tr>
            </thead>
            <tbody>
              {hub.rows.map((row) => (
                <tr key={row.businessId}>
                  <td>
                    <strong>{row.nameAr}</strong>
                    {row.nameEn ? <div style={{ fontSize: '0.78rem', color: '#4b5563' }}>{row.nameEn}</div> : null}
                    <div style={{ fontSize: '0.75rem', color: '#4b5563' }}>{row.branchCount}<AdminLabel value={" فروع"} /></div>
                  </td>
                  <td dir="ltr">
                    <Link href={`/m/${row.publicId}`} target="_blank">
                      /m/{row.publicId}
                    </Link>
                  </td>
                  <td>
                    {row.enabledProviders.length === 0 ? (
                      <span className="v2-badge"><AdminLabel value={"لا يوجد تتبع خارجي"} /></span>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                        {row.enabledProviders.map((p) => {
                          const label = isMarketingProvider(p.provider)
                            ? MARKETING_PROVIDER_META[p.provider].shortMark
                            : p.provider;
                          return (
                            <span
                              key={p.provider}
                              className={`v2-badge ${p.verificationStatus === 'VERIFIED' ? 'v2-badge--ok' : 'v2-badge--warn'}`}
                              title={`${p.provider}: ${p.verificationStatus}`}
                            >
                              {label} ({p.verificationStatus === 'VERIFIED' ? '✓' : '…'})
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td className="admin__numeric">{row.menuVisits}</td>
                  <td className="admin__numeric">{row.qrTraffic}</td>
                  <td className="admin__numeric">{row.productViews}</td>
                  <td className="admin__numeric">{row.deliveryClicks}</td>
                  <td className="admin__numeric">
                    {row.whatsappClicks} / {row.phoneClicks} / {row.mapsClicks}
                  </td>
                  {hasFinancialRows && (row.nonFinancialMarketing ? <td colSpan={3}><AdminLabel value={"مستبعد من التسويق"} /></td> : <>
                  <td className="admin__numeric">{row.confirmedOrders}</td>
                  <td className="admin__numeric">{money(row.actualRevenueMinor, row.currency)}</td>
                  <td className="admin__numeric">{row.roas !== null ? `${row.roas}x` : '—'}</td>
                  </>)}
                  <td>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <Link
                        href={`/admin/businesses/${row.businessId}/marketing`}
                        className="admin__button admin__button--secondary"
                      ><AdminLabel value={"التسويق والتتبع"} /></Link>
                      <Link
                        href={`/admin/businesses/${row.businessId}/channels`}
                        className="admin__button admin__button--secondary"
                      ><AdminLabel value={"منصات التوصيل"} /></Link>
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
