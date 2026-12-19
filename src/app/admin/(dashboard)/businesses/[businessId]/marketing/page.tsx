
import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import {
  getMarketingIntegrationsWorkspace,
  getRestaurantMarketingReport,
} from '@/server/marketing/integrations';
import { TenantAccessError } from '@/server/tenancy/context';
import { formatMinorAsDecimal } from '@/lib/money';
import { AdSpendLoggerPanel, MarketingProviderCard } from './marketing-client';

export const dynamic = 'force-dynamic';

export default async function BusinessMarketingIntegrationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { businessId } = await params;
  const query = await searchParams;
  const user = await requireUser();

  const branchId = typeof query.branchId === 'string' && query.branchId ? query.branchId : null;
  const days = query.days === '7' ? 7 : query.days === '90' ? 90 : 30;

  let workspace;
  let report;
  try {
    [workspace, report] = await Promise.all([
      getMarketingIntegrationsWorkspace(user, businessId, branchId),
      getRestaurantMarketingReport(user, businessId, { branchId, windowDays: days }),
    ]);
  } catch (err) {
    if (err instanceof TenantAccessError) notFound();
    throw err;
  }

  const currency = workspace.business.currency;
  const money = (minor: number | null) =>
    minor === null ? '—' : `${formatMinorAsDecimal(minor, currency)} ${currency}`;

  const baseHref = `/admin/businesses/${businessId}/marketing`;
  const branchParam = workspace.selectedBranchId ? `&branchId=${encodeURIComponent(workspace.selectedBranchId)}` : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"مركز التسويق والتكاملات"} en={"Marketing Integrations & Attribution"} both={"مركز التسويق والتكاملات · Marketing Integrations & Attribution"} /></h1>
          <p className="admin__subtitle">
            {workspace.business.nameAr} ({workspace.business.publicId}<AdminLabel value={") — إعداد مستقل لخدمات التتبع والتسويق المباشرة ( GA4, GTM, Google Ads, GSC, Meta, TikTok, Snapchat, Clarity, WhatsApp Business) "} />{report.nonFinancialMarketing ? <AdminLabel value={"وتقارير الزيارات والتفاعل والإنفاق الإعلاني فقط."} /> : <AdminLabel value={"وتقارير أداء الحملات والعائد الفعلي."} />}
          </p>
        </div>
        <div className="admin__actions">
          <Link href="/admin/marketing" className="admin__button admin__button--secondary"><AdminLabel value={"المركز الموحد لجميع المطاعم"} /></Link>
          <Link href={`/admin/businesses/${businessId}/channels`} className="admin__button admin__button--secondary"><AdminLabel value={"منصات التوصيل والقنوات"} /></Link>
        </div>
      </header>

      {/* Branch Scope & Timeframe Filter */}
      <section className="admin__panel">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
            <strong><AdminLabel value={"النطاق:"} /></strong>
            {!workspace.branchRestricted ? (
              <Link
                href={`${baseHref}?days=${days}`}
                className={`admin__button ${!workspace.selectedBranchId ? '' : 'admin__button--secondary'}`}
              ><AdminLabel value={"المطعم بالكامل"} /></Link>
            ) : null}
            {workspace.branches.map((br) => (
              <Link
                key={br.id}
                href={`${baseHref}?days=${days}&branchId=${encodeURIComponent(br.id)}`}
                className={`admin__button ${workspace.selectedBranchId === br.id ? '' : 'admin__button--secondary'}`}
              ><AdminLabel value={"فرع: "} />{br.nameAr}
              </Link>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {[7, 30, 90].map((d) => (
              <Link
                key={d}
                href={`${baseHref}?days=${d}${branchParam}`}
                className={`admin__button ${days === d ? '' : 'admin__button--secondary'}`}
              >
                {d}<AdminLabel value={" يوم"} /></Link>
            ))}
          </div>
        </div>
      </section>

      {/* 18-Metric Marketing Performance Overview */}
      <AdminAttributes><section className="v2-kpi-grid" aria-label="مؤشرات الأداء التسويقي الفعلية">
        <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"زيارات المنيو / الزوار"} /></div>
          <div className="v2-kpi__value">{report.metrics.menuVisits}</div>
          <div className="v2-kpi__sub"><AdminLabel value={"زوار فريدون (يومي): "} />{report.metrics.uniqueVisitors}<AdminLabel value={" · QR: "} />{report.metrics.qrCodeTraffic}</div>
        </div>
        <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"مشاهدات الأصناف"} /></div>
          <div className="v2-kpi__value">{report.metrics.productViews}</div>
          <div className="v2-kpi__sub"><AdminLabel value={"نقرات التوصيل الصادرة: "} />{report.metrics.deliveryPlatformClicks}</div>
        </div>
        <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"نقرات التواصل المباشر"} /></div>
          <div className="v2-kpi__value">
            {report.metrics.whatsappClicks + report.metrics.phoneClicks + report.metrics.mapsClicks}
          </div>
          <div className="v2-kpi__sub"><AdminLabel value={"واتساب: "} />{report.metrics.whatsappClicks}<AdminLabel value={" · هاتف: "} />{report.metrics.phoneClicks}<AdminLabel value={" · خرائط Google: "} />{report.metrics.mapsClicks}
          </div>
        </div>
        {!report.nonFinancialMarketing && <>
        <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"الطلبات المباشرة المؤكدة"} /></div>
          <div className="v2-kpi__value">{report.metrics.confirmedOrders}</div>
          <div className="v2-kpi__sub"><AdminLabel value={"معدل التحويل: "} />{report.metrics.conversionRatePct !== null ? `${report.metrics.conversionRatePct}%` : '—'}<AdminLabel value={" · ملغى: "} />{report.metrics.cancelledOrders}
          </div>
        </div>
        <div className="v2-kpi">
          <div className="v2-kpi__label"><AdminLabel value={"الإيراد الفعلي ومتوسط الطلب"} /></div>
          <div className="v2-kpi__value">{money(report.metrics.actualRevenueMinor)}</div>
          <div className="v2-kpi__sub"><AdminLabel value={"متوسط الفاتورة (AOV): "} />{money(report.metrics.averageOrderValueMinor)}</div>
        </div>
        </>}
        <div className="v2-kpi">
          <div className="v2-kpi__label">{report.nonFinancialMarketing ? <AdminLabel value={"الإنفاق الإعلاني"} /> : <AdminLabel value={"الإنفاق الإعلاني و ROAS الفعلي"} />}</div>
          <div className="v2-kpi__value">
            {report.metrics.hasAdSpendData ? money(report.metrics.totalAdSpendMinor) : <AdminLabel value={"غير مُدخل"} />}
          </div>
          {!report.nonFinancialMarketing && <div className="v2-kpi__sub">
            ROAS: {report.metrics.roas !== null ? `${report.metrics.roas}x` : <AdminLabel value={"يتطلب إنفاقاً وإيراداً فعلياً"} />}
          </div>}
        </div>
      </section></AdminAttributes>

      {/* Traffic Sources & UTM Campaign Performance */}
      <div className="v2-split">
        <section className="admin__panel">
          <h2 className="admin__panel-title"><AdminLabel value={"مصادر الزيارات · Traffic Sources ("} />{days}d)</h2>
          {report.trafficSources.length === 0 ? (
            <p className="admin__subtitle"><AdminLabel value={"لا توجد زيارات مسجلة خلال هذه الفترة."} /></p>
          ) : (
            <div className="admin__table-scroll">
              <table className="admin__table">
                <thead>
                  <tr>
                    <th><AdminLabel value={"المصدر / النطاق"} /></th>
                    <th><AdminLabel value={"الزيارات"} /></th>
                  </tr>
                </thead>
                <tbody>
                  {report.trafficSources.map((s) => (
                    <tr key={s.source}>
                      <td dir="ltr">{s.source}</td>
                      <td className="admin__numeric">{s.visits}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin__panel">
          <h2 className="admin__panel-title"><AdminText ar={"أداء حملات UTM"} en={"UTM Campaign Performance"} both={"أداء حملات UTM · UTM Campaign Performance"} /></h2>
          {report.utmCampaigns.length === 0 ? (
            <p className="admin__subtitle"><AdminLabel value={"لا توجد زيارات أو نقرات بوسوم UTM خلال هذه الفترة."} /></p>
          ) : (
            <div className="admin__table-scroll">
              <table className="admin__table">
                <thead>
                  <tr>
                    <th>utm_source</th>
                    <th>utm_medium</th>
                    <th>utm_campaign</th>
                    <th><AdminLabel value={"زيارات"} /></th>
                    <th><AdminLabel value={"نقرات التوصيل"} /></th>
                  </tr>
                </thead>
                <tbody>
                  {report.utmCampaigns.map((c, idx) => (
                    <tr key={`${c.utmSource}-${c.utmCampaign}-${idx}`}>
                      <td dir="ltr">{c.utmSource}</td>
                      <td dir="ltr">{c.utmMedium}</td>
                      <td dir="ltr">{c.utmCampaign}</td>
                      <td className="admin__numeric">{c.visits}</td>
                      <td className="admin__numeric">{c.deliveryClicks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Channel financial analytics are excluded by the restaurant marketing policy. */}
      {!report.nonFinancialMarketing && <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"عمولات القنوات وصافي التسويات وهامش المساهمة"} en={"Channel Economics vs Confirmed Transactions"} both={"عمولات القنوات وصافي التسويات وهامش المساهمة · Channel Economics vs Confirmed Transactions"} /></h2>
        <p className="admin__subtitle"><AdminLabel value={"تُعرض النقرات الصادرة بشكل منفصل تماماً عن الطلبات المؤكدة. متوسط العمولة وصافي التسوية والهامش مبني على بيانات التسعير والتكاليف الفعلية المدخلة في كتالوج القنوات."} /></p>
        {report.channelEconomics.length === 0 ? (
          <p className="admin__subtitle"><AdminLabel value={"لا توجد بيانات قنوات بعد."} /></p>
        ) : (
          <div className="admin__table-scroll">
            <table className="admin__table">
              <thead>
                <tr>
                  <th><AdminLabel value={"القناة"} /></th>
                  <th><AdminLabel value={"أصناف مسعّرة"} /></th>
                  <th><AdminLabel value={"متوسط العمولة %"} /></th>
                  <th><AdminLabel value={"متوسط صافي التسوية (وحدة)"} /></th>
                  <th><AdminLabel value={"متوسط هامش المساهمة (وحدة)"} /></th>
                  <th><AdminLabel value={"نقرات صادرة (غير مؤكدة)"} /></th>
                  <th><AdminLabel value={"طلبات مؤكدة"} /></th>
                  <th><AdminLabel value={"إيراد فعلي مؤكد"} /></th>
                </tr>
              </thead>
              <tbody>
                {report.channelEconomics.map((row) => (
                  <tr key={row.channel}>
                    <td dir="ltr"><strong>{row.channel}</strong></td>
                    <td className="admin__numeric">{row.listedItems}</td>
                    <td className="admin__numeric">{row.avgCommissionPct}%</td>
                    <td className="admin__numeric">{row.listedItems > 0 ? money(row.avgSettlementMinor) : '—'}</td>
                    <td className="admin__numeric">{money(row.avgContributionMinor)}</td>
                    <td className="admin__numeric">{row.outboundClicks}</td>
                    <td className="admin__numeric">{row.confirmedOrders}</td>
                    <td className="admin__numeric">{money(row.confirmedRevenueMinor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>}

      {/* All 10 Marketing & Tracking Provider Cards */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <h2 className="admin__panel-title"><AdminText ar={"مزودو التتبع والتسويق المباشر"} en={"Marketing & Tracking Providers"} both={"مزودو التتبع والتسويق المباشر · Marketing & Tracking Providers"} /></h2>
        {workspace.providers.map((item) => (
          <MarketingProviderCard
            key={`${workspace.selectedBranchId ?? '__business__'}-${item.provider}`}
            businessId={businessId}
            branchId={workspace.selectedBranchId}
            item={item}
          />
        ))}
      </section>

      {/* Verified Ad Spend Logger */}
      <AdSpendLoggerPanel
        businessId={businessId}
        branchId={workspace.selectedBranchId}
        currency={currency}
        spends={workspace.adSpends}
      />
    </div>
  );
}
