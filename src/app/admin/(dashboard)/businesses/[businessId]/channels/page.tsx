
import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getDeliveryPlatformsWorkspace } from '@/server/channels/platforms';
import { TenantAccessError } from '@/server/tenancy/context';
import { SALES_CHANNELS } from '@/lib/channel-pricing';
import { formatMinorAsDecimal } from '@/lib/money';
import { BranchItemChannelOverrideForm, CustomPlatformCreateForm, PlatformConfigCard } from './channels-client';

export const dynamic = 'force-dynamic';

export default async function OnlineSalesChannelsPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ branchId?: string }>;
}) {
  const { businessId } = await params;
  const { branchId } = await searchParams;
  const user = await requireUser();

  const workspace = await getDeliveryPlatformsWorkspace(user, businessId, branchId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const base = `/admin/businesses/${businessId}/channels`;
  const currency = workspace.business.currency;
  const money = (minor: number | null) =>
    minor === null ? '—' : `${formatMinorAsDecimal(minor, currency)} ${currency}`;

  const totalOutboundClicks = workspace.platforms.reduce((s, p) => s + p.metrics30d.outboundClicks, 0);
  const totalConfirmedOrders = workspace.platforms.reduce((s, p) => s + p.metrics30d.confirmedOrders, 0);
  const totalActualRevenue = workspace.platforms.reduce((s, p) => s + p.metrics30d.actualRevenueMinor, 0);
  const enabledCount = workspace.platforms.filter((p) => p.isEnabled).length;

  return (
    <div lang="ar" dir="rtl" className="rws__content">
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"منصات التوصيل وقنوات البيع"} en={"Delivery Platforms & Sales Channels"} both={"منصات التوصيل وقنوات البيع · Delivery Platforms & Sales Channels"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"إعداد مستقل لكل مطعم ولكل فرع عبر 14 منصة وقناة بيع (هنقرستيشن، جاهز، كيتا، نينجا، ذا شيفز، نون فود، تويو، كريم، مرسول، Deliverect، الموقع، واتساب، التوصيل المباشر، الاستلام من الفرع)."} /></p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Link href={`/admin/businesses/${businessId}/channel-pricing`} className="admin__button"><AdminLabel value={"كتالوج تسعير القنوات والربحية"} /></Link>
          <Link href="/admin/delivery-platforms" className="admin__button admin__button--secondary"><AdminLabel value={"اللوحة المركزية لكل المطاعم"} /></Link>
        </div>
      </header>

      {/* Branch Scope Selector */}
      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"نطاق الإعداد"} en={"Restaurant / Branch Scope"} both={"نطاق الإعداد · Restaurant / Branch Scope"} /></h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <Link
            href={base}
            className={`admin__button ${!workspace.activeBranch ? '' : 'admin__button--secondary'}`}
          ><AdminLabel value={"الإعداد العام للمطعم ("} />{workspace.business.nameAr})
          </Link>
          {workspace.branches.map((branch) => (
            <Link
              key={branch.id}
              href={`${base}?branchId=${encodeURIComponent(branch.id)}`}
              className={`admin__button ${workspace.activeBranch?.id === branch.id ? '' : 'admin__button--secondary'}`}
            ><AdminLabel value={"فرع: "} />{branch.nameAr}
            </Link>
          ))}
        </div>
      </section>

      {/* KPI Strip separating Clicks from Confirmed Orders & Revenue */}
      <AdminAttributes><section className="admin__cards" aria-label="ملخص أداء القنوات">
        <div className="admin__card">
          <span className="admin__metric">{enabledCount} / {SALES_CHANNELS.length}</span>
          <span className="admin__metric-label"><AdminText ar={"القنوات المفعّلة"} en={"Enabled Platforms"} both={"القنوات المفعّلة · Enabled Platforms"} /></span>
        </div>
        <div className="admin__card">
          <span className="admin__metric">{totalOutboundClicks}</span>
          <span className="admin__metric-label"><AdminText ar={"نقرات صادرة (30 يوم)"} en={"Outbound Clicks"} both={"نقرات صادرة (30 يوم) · Outbound Clicks"} /></span>
        </div>
        <div className="admin__card">
          <span className="admin__metric">{totalConfirmedOrders}</span>
          <span className="admin__metric-label"><AdminText ar={"طلبات مؤكدة فعلياً (30 يوم)"} en={"Confirmed Orders"} both={"طلبات مؤكدة فعلياً (30 يوم) · Confirmed Orders"} /></span>
        </div>
        <div className="admin__card">
          <span className="admin__metric">{formatMinorAsDecimal(totalActualRevenue, currency)}</span>
          <span className="admin__metric-label"><AdminLabel value={"إيراد فعلي مؤكد ("} />{currency}<AdminLabel value={") · Actual Revenue"} /></span>
        </div>
      </section></AdminAttributes>

      {/* Performance Comparison Table */}
      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"مقارنة أداء قنوات البيع (آخر 30 يوماً)"} en={"Channel Performance Comparison"} both={"مقارنة أداء قنوات البيع (آخر 30 يوماً) · Channel Performance Comparison"} /></h2>
        <p className="admin__subtitle"><AdminLabel value={"تُعرض النقرات الصادرة (Outbound Clicks) في عمود مستقل عن الطلبات المؤكدة والإيرادات الفعلية (Confirmed Orders & Actual Revenue)."} /></p>
        <div className="admin__table-scroll">
          <table className="admin__table">
            <thead>
              <tr>
                <th><AdminLabel value={"القناة"} /></th>
                <th><AdminLabel value={"الحالة"} /></th>
                <th><AdminLabel value={"العمولة %"} /></th>
                <th><AdminLabel value={"صافي تحويل لكل 100 "} />{currency}</th>
                <th><AdminLabel value={"الأصناف المسعّرة"} /></th>
                <th><AdminLabel value={"النقرات الصادرة"} /></th>
                <th><AdminLabel value={"زوار فريدون (نقرات)"} /></th>
                <th><AdminLabel value={"الطلبات المؤكدة"} /></th>
                <th><AdminLabel value={"الإيراد الفعلي المؤكد"} /></th>
                <th><AdminLabel value={"حالة API"} /></th>
              </tr>
            </thead>
            <tbody>
              {workspace.platforms.map((p) => (
                <tr key={p.channel}>
                  <td>
                    <strong>{p.meta.nameAr}</strong> <span style={{ color: '#4b5563' }}>({p.channel})</span>
                  </td>
                  <td>
                    <span className={`v2-badge ${p.isEnabled ? 'v2-badge--ok' : ''}`}>
                      {p.isEnabled ? <AdminLabel value={"مفعّل"} /> : <AdminLabel value={"معطّل"} />}
                    </span>
                  </td>
                  <td className="admin__numeric">{(p.commissionBps / 100).toFixed(1)}%</td>
                  <td className="admin__numeric">
                    {p.unitEconomics100 ? money(p.unitEconomics100.settlementMinor) : '—'}
                  </td>
                  <td className="admin__numeric">
                    {p.metrics30d.availableItems} / {p.metrics30d.listedItems}
                  </td>
                  <td className="admin__numeric">{p.metrics30d.outboundClicks}</td>
                  <td className="admin__numeric">{p.metrics30d.uniqueClickVisitors}</td>
                  <td className="admin__numeric">{p.metrics30d.confirmedOrders}</td>
                  <td className="admin__numeric">{money(p.metrics30d.actualRevenueMinor)}</td>
                  <td>
                    <span className={`v2-badge ${p.apiDiag.credentialsConfigured ? 'v2-badge--ok' : 'v2-badge--warn'}`}>
                      {p.apiDiag.credentialsConfigured ? <AdminLabel value={"جاهز / مباشر"} /> : 'CSV + روابط'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Branch-Specific Item Price & Availability Override */}
      {workspace.activeBranch ? (
        <BranchItemChannelOverrideForm
          businessId={businessId}
          branchId={workspace.activeBranch.id}
          branchName={workspace.activeBranch.nameAr}
          items={workspace.items}
          channels={SALES_CHANNELS}
        />
      ) : null}

      {/* Per-Platform Independent Settings Cards */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <h2 className="admin__panel-title"><AdminLabel value={"إعدادات المنصات المستقلة ("} />{workspace.activeBranch ? `فرع: ${workspace.activeBranch.nameAr}` : <AdminLabel value={"الإعداد العام للمطعم"} />})
        </h2>
        {workspace.platforms.map((platform) => (
          <PlatformConfigCard
            key={`${workspace.scopeKey}-${platform.channel}`}
            businessId={businessId}
            branchId={workspace.activeBranch?.id ?? null}
            currency={currency}
            platform={platform}
          />
        ))}
        <CustomPlatformCreateForm
          businessId={businessId}
          branchId={workspace.activeBranch?.id ?? null}
        />
      </section>

      {/* UTM Campaign Attribution Table */}
      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"تتبع حملات UTM للروابط الصادرة"} en={"UTM Campaign Attribution (30d)"} both={"تتبع حملات UTM للروابط الصادرة · UTM Campaign Attribution (30d)"} /></h2>
        {workspace.utmCampaigns.length === 0 ? (
          <p className="admin__subtitle"><AdminLabel value={"لا توجد نقرات مسجلة بوسوم UTM خلال آخر 30 يوماً بعد."} /></p>
        ) : (
          <div className="admin__table-scroll">
            <table className="admin__table">
              <thead>
                <tr>
                  <th><AdminLabel value={"القناة"} /></th>
                  <th>utm_source</th>
                  <th>utm_medium</th>
                  <th>utm_campaign</th>
                  <th><AdminLabel value={"النقرات الصادرة"} /></th>
                </tr>
              </thead>
              <tbody>
                {workspace.utmCampaigns.map((row, idx) => (
                  <tr key={`${row.channel}-${row.campaign}-${idx}`}>
                    <td>{row.channel}</td>
                    <td dir="ltr">{row.source}</td>
                    <td dir="ltr">{row.medium}</td>
                    <td dir="ltr">{row.campaign}</td>
                    <td className="admin__numeric">{row.clicks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sync Runs Audit Ledger */}
      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"سجل عمليات المزامنة والمطابقة"} en={"Official API Sync Audit Log"} both={"سجل عمليات المزامنة والمطابقة · Official API Sync Audit Log"} /></h2>
        {workspace.syncRuns.length === 0 ? (
          <p className="admin__subtitle"><AdminLabel value={"لم تُنفَّذ عمليات مزامنة بعد."} /></p>
        ) : (
          <div className="admin__table-scroll">
            <table className="admin__table">
              <thead>
                <tr>
                  <th><AdminLabel value={"التاريخ"} /></th>
                  <th><AdminLabel value={"القناة"} /></th>
                  <th><AdminLabel value={"العملية"} /></th>
                  <th><AdminLabel value={"الحالة"} /></th>
                  <th><AdminLabel value={"التفاصيل"} /></th>
                  <th><AdminLabel value={"السجلات"} /></th>
                </tr>
              </thead>
              <tbody>
                {workspace.syncRuns.map((run) => (
                  <tr key={run.id}>
                    <td dir="ltr">{run.createdAt.toISOString().slice(0, 16).replace('T', ' ')}</td>
                    <td>{run.channel}</td>
                    <td dir="ltr">{run.operation}</td>
                    <td>
                      <span
                        className={`v2-badge ${
                          run.status === 'SUCCEEDED'
                            ? 'v2-badge--ok'
                            : run.status === 'FAILED'
                              ? 'v2-badge--danger'
                              : 'v2-badge--warn'
                        }`}
                      >
                        {run.status}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'normal', minWidth: '18rem' }}>{run.summary}</td>
                    <td className="admin__numeric">{run.recordsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
