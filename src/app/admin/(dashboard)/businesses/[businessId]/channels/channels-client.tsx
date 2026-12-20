'use client';

import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { startTransition, useActionState } from 'react';
import {
  saveBranchChannelConfigAction,
  saveBranchChannelItemOverrideAction,
  triggerChannelSyncAction,
} from '@/server/admin/v2-actions';
import type { ActionState } from '@/server/admin/actions';
import { formatMinorAsDecimal } from '@/lib/money';
import type { SalesChannelMetadata } from '@/lib/channel-pricing';

export interface PlatformRowVM {
  channel: string;
  meta: SalesChannelMetadata;
  hasDirectScopeConfig: boolean;
  isEnabled: boolean;
  showOnStorefront: boolean;
  platformRestaurantId: string;
  platformBranchId: string;
  storeUrl: string;
  orderingUrl: string;
  logoUrl: string;
  commissionBps: number;
  paymentBps: number;
  fixedPaymentMinor: number;
  feeTaxBps: number;
  deliveryChargeMinor: number;
  promoContributionBps: number;
  targetMarginBps: number;
  lowMarginAlertBps: number;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  apiEndpoint: string;
  apiEnvPrefix: string;
  menuSyncEnabled: boolean;
  orderSyncEnabled: boolean;
  settlementSyncEnabled: boolean;
  lastSyncStatus: string;
  lastSyncMessage: string | null;
  notes: string;
  trackedLink: string;
  qrDownloadUrl: string;
  apiDiag: {
    credentialsConfigured: boolean;
    missingEnvVars: string[];
    statusLabelAr: string;
    apiSupport: string;
  };
  isCustomPlatform?: boolean;
  connectivityStages?: {
    externalLinkConnected: boolean;
    outboundClickTrackingEnabled: boolean;
    officialApiCredentialsConfigured: boolean;
    apiConnectionVerified: boolean;
    menuSyncEnabled: boolean;
    orderSyncEnabled: boolean;
    settlementReconciliationEnabled: boolean;
  };
  unitEconomics100: {
    chargedMinor: number;
    commissionMinor: number;
    paymentMinor: number;
    feeTaxMinor: number;
    settlementMinor: number;
  } | null;
  metrics30d: {
    outboundClicks: number;
    uniqueClickVisitors: number;
    confirmedOrders: number;
    actualRevenueMinor: number;
    listedItems: number;
    availableItems: number;
  };
}

export function PlatformConfigCard({
  businessId,
  branchId,
  currency,
  platform,
}: {
  businessId: string;
  branchId: string | null;
  currency: string;
  platform: PlatformRowVM;
}) {
  const [saveState, submitSave, saving] = useActionState<ActionState, FormData>(
    saveBranchChannelConfigAction.bind(null, businessId),
    {},
  );
  const [syncState, submitSync, syncing] = useActionState<ActionState, FormData>(
    triggerChannelSyncAction.bind(null, businessId),
    {},
  );

  const fmtPct = (bps: number) => (bps / 100).toString();
  const fmtMoney = (minor: number) => formatMinorAsDecimal(minor, currency);
  const stages = platform.connectivityStages ?? {
    externalLinkConnected: Boolean(platform.orderingUrl || platform.storeUrl),
    outboundClickTrackingEnabled: Boolean(platform.isEnabled && (platform.orderingUrl || platform.storeUrl || platform.meta.category === 'direct')),
    officialApiCredentialsConfigured: platform.apiDiag.credentialsConfigured,
    apiConnectionVerified: false,
    menuSyncEnabled: platform.menuSyncEnabled,
    orderSyncEnabled: platform.orderSyncEnabled,
    settlementReconciliationEnabled: platform.settlementSyncEnabled,
  };

  return (
    <details className="admin__panel" open={platform.isEnabled}>
      <summary style={{ cursor: 'pointer', listStyle: 'none' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            {platform.logoUrl ? (
              <img
                src={platform.logoUrl}
                alt={platform.meta.nameAr}
                style={{ width: 34, height: 34, borderRadius: 8, objectFit: 'contain', border: '1px solid #dfe3e8', background: '#fff' }}
              />
            ) : (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  background: platform.meta.brandBg,
                  color: platform.meta.brandFg,
                  fontWeight: 800,
                  fontSize: '0.8rem',
                }}
              >
                {platform.meta.shortMark}
              </span>
            )}
            <div>
              <strong>{platform.meta.nameAr}</strong>{' '}
              <span style={{ color: '#4b5563', fontSize: '0.85rem' }}>({platform.meta.nameEn})</span>
              {platform.isCustomPlatform ? (
                <span className="v2-badge" style={{ marginInlineStart: '0.4rem' }}><AdminText ar={"منصة مخصصة"} en={"Custom"} both={"منصة مخصصة · Custom"} /></span>
              ) : null}
              <div style={{ fontSize: '0.75rem', color: '#4b5563' }}><AdminLabel value={"عمولة "} />{fmtPct(platform.commissionBps)}<AdminLabel value={"% · دفع "} />{fmtPct(platform.paymentBps)}<AdminLabel value={"% · ضريبة رسوم "} />{fmtPct(platform.feeTaxBps)}%
                {platform.unitEconomics100
                  ? ` · صافي تحويل لكل 100 ${currency}: ${fmtMoney(platform.unitEconomics100.settlementMinor)} ${currency}`
                  : ''}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
            <span className={`v2-badge ${platform.isEnabled ? 'v2-badge--ok' : ''}`}>
              {platform.isEnabled ? <AdminLabel value={"مفعّل · Enabled"} /> : <AdminLabel value={"معطّل · Disabled"} />}
            </span>
            <span className={`v2-badge ${platform.apiDiag.credentialsConfigured ? 'v2-badge--ok' : 'v2-badge--warn'}`}>
              {platform.apiDiag.statusLabelAr}
            </span>
            <span className="v2-badge"><AdminLabel value={"نقرات: "} />{platform.metrics30d.outboundClicks}<AdminLabel value={" · طلبات مؤكدة: "} />{platform.metrics30d.confirmedOrders}
            </span>
          </div>
        </div>
      </summary>

      <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Explicit 7-stage connectivity matrix (never fabricates API connectivity) */}
        <div
          aria-label={`مصفوفة حالة الربط لمنصة ${platform.channel}`}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}
        >
          <span className={`v2-badge ${stages.externalLinkConnected ? 'v2-badge--ok' : ''}`}><AdminLabel value={"1. رابط الطلب الخارجي: "} />{stages.externalLinkConnected ? <AdminLabel value={"متصل"} /> : <AdminLabel value={"غير مضاف"} />}
          </span>
          <span className={`v2-badge ${stages.outboundClickTrackingEnabled ? 'v2-badge--ok' : ''}`}><AdminLabel value={"2. تتبع النقرات الصادرة: "} />{stages.outboundClickTrackingEnabled ? <AdminLabel value={"مفعّل"} /> : <AdminLabel value={"متوقف"} />}
          </span>
          <span className={`v2-badge ${stages.officialApiCredentialsConfigured ? 'v2-badge--ok' : 'v2-badge--warn'}`}><AdminLabel value={"3. بيانات اعتماد API الرسمية: "} />{stages.officialApiCredentialsConfigured ? <AdminLabel value={"مهيأة"} /> : <AdminLabel value={"غير مهيأة"} />}
          </span>
          <span className={`v2-badge ${stages.apiConnectionVerified ? 'v2-badge--ok' : 'v2-badge--warn'}`}><AdminLabel value={"4. التحقق الفعلي من اتصال API: "} />{stages.apiConnectionVerified ? <AdminLabel value={"مُتحقق منه"} /> : <AdminLabel value={"غير مُتحقق منه"} />}
          </span>
          <span className={`v2-badge ${stages.menuSyncEnabled ? 'v2-badge--ok' : ''}`}><AdminLabel value={"5. مزامنة القائمة: "} />{stages.menuSyncEnabled ? <AdminLabel value={"مفعّلة"} /> : <AdminLabel value={"غير مفعّلة"} />}
          </span>
          <span className={`v2-badge ${stages.orderSyncEnabled ? 'v2-badge--ok' : ''}`}><AdminLabel value={"6. مزامنة الطلبات: "} />{stages.orderSyncEnabled ? <AdminLabel value={"مفعّلة"} /> : <AdminLabel value={"غير مفعّلة"} />}
          </span>
          <span className={`v2-badge ${stages.settlementReconciliationEnabled ? 'v2-badge--ok' : ''}`}><AdminLabel value={"7. مطابقة التسويات: "} />{stages.settlementReconciliationEnabled ? <AdminLabel value={"مفعّلة"} /> : <AdminLabel value={"غير مفعّلة"} />}
          </span>
        </div>

        <div className="v2-alert v2-alert--info">
          <strong><AdminLabel value={"حالة التكامل الرسمي ("} />{platform.channel}):</strong> {platform.meta.apiNoteAr}
          {platform.apiDiag.missingEnvVars.length > 0 ? (
            <div style={{ marginTop: '0.25rem', fontSize: '0.78rem' }} dir="ltr"><AdminLabel value={"Required server env vars: "} /><code>{platform.apiDiag.missingEnvVars.join(', ')}</code>
            </div>
          ) : null}
        </div>

        <form
          className="admin__form"
          aria-label={`إعداد منصة ${platform.channel}`}
          onSubmit={(event) => {
            event.preventDefault();
            const fd = new FormData(event.currentTarget);
            startTransition(() => submitSave(fd));
          }}
        >
          <input type="hidden" name="channel" value={platform.channel} />
          <input type="hidden" name="branchId" value={branchId ?? ''} />
          {platform.isCustomPlatform ? <input type="hidden" name="isCustomPlatform" value="true" /> : null}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
              <input type="checkbox" name="isEnabled" defaultChecked={platform.isEnabled} /><AdminLabel value={"تفعيل هذه القناة لهذا "} />{branchId ? <AdminLabel value={"الفرع"} /> : <AdminLabel value={"المطعم"} />}
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
              <input type="checkbox" name="showOnStorefront" defaultChecked={platform.showOnStorefront} /><AdminLabel value={"إظهار زر الطلب على واجهة المنيو للعملاء"} /></label>
          </div>

          <div className="admin__grid">
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"معرّف المطعم في المنصة"} en={"Platform Restaurant ID"} both={"معرّف المطعم في المنصة · Platform Restaurant ID"} /></span>
              <input name="platformRestaurantId" className="admin__input" dir="ltr" defaultValue={platform.platformRestaurantId} placeholder="e.g. HS-REST-4491" />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"معرّف الفرع في المنصة"} en={"Platform Branch ID"} both={"معرّف الفرع في المنصة · Platform Branch ID"} /></span>
              <input name="platformBranchId" className="admin__input" dir="ltr" defaultValue={platform.platformBranchId} placeholder="e.g. BR-RUH-01" />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"رابط المتجر"} en={"Store URL"} both={"رابط المتجر · Store URL"} /></span>
              <input name="storeUrl" type="url" className="admin__input" dir="ltr" defaultValue={platform.storeUrl} placeholder="https://..." />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"رابط الطلب المباشر"} en={"Ordering URL"} both={"رابط الطلب المباشر · Ordering URL"} /></span>
              <input name="orderingUrl" type="url" className="admin__input" dir="ltr" defaultValue={platform.orderingUrl} placeholder="https://..." />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"رابط شعار مخصص (اختياري)"} en={"Custom Logo URL"} both={"رابط شعار مخصص (اختياري) · Custom Logo URL"} /></span>
              <input name="logoUrl" type="url" className="admin__input" dir="ltr" defaultValue={platform.logoUrl} placeholder="https://..." />
            </label>
          </div>

          <div className="admin__grid">
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"نسبة العمولة (%)"} en={"Commission"} both={"نسبة العمولة (%) · Commission"} /></span>
              <input name="commission" className="admin__input" dir="ltr" inputMode="decimal" defaultValue={fmtPct(platform.commissionBps)} />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"رسوم الدفع الإلكتروني (%)"} en={"Payment Fee"} both={"رسوم الدفع الإلكتروني (%) · Payment Fee"} /></span>
              <input name="payment" className="admin__input" dir="ltr" inputMode="decimal" defaultValue={fmtPct(platform.paymentBps)} />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminLabel value={"رسوم دفع ثابتة ("} />{currency}<AdminLabel value={") · Fixed Fee"} /></span>
              <input name="fixedPayment" className="admin__input" dir="ltr" inputMode="decimal" defaultValue={fmtMoney(platform.fixedPaymentMinor)} />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"ضريبة الرسوم VAT (%)"} en={"Tax on Fees"} both={"ضريبة الرسوم VAT (%) · Tax on Fees"} /></span>
              <input name="feeTax" className="admin__input" dir="ltr" inputMode="decimal" defaultValue={fmtPct(platform.feeTaxBps)} />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminLabel value={"تكلفة التوصيل ("} />{currency}<AdminLabel value={") · Delivery Charge"} /></span>
              <input name="deliveryCharge" className="admin__input" dir="ltr" inputMode="decimal" defaultValue={fmtMoney(platform.deliveryChargeMinor)} />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"مساهمة العروض (%)"} en={"Promo Contribution"} both={"مساهمة العروض (%) · Promo Contribution"} /></span>
              <input name="promoContribution" className="admin__input" dir="ltr" inputMode="decimal" defaultValue={fmtPct(platform.promoContributionBps)} />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminLabel value={"هامش الربح المستهدف (%)"} /></span>
              <input name="targetMargin" className="admin__input" dir="ltr" inputMode="decimal" defaultValue={fmtPct(platform.targetMarginBps)} />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminLabel value={"حد تنبيه الربحية المنخفضة (%)"} /></span>
              <input name="lowMarginAlert" className="admin__input" dir="ltr" inputMode="decimal" defaultValue={fmtPct(platform.lowMarginAlertBps)} />
            </label>
          </div>

          <div className="admin__grid">
            <label className="admin__field">
              <span className="admin__label">UTM Source</span>
              <input name="utmSource" className="admin__input" dir="ltr" defaultValue={platform.utmSource} />
            </label>
            <label className="admin__field">
              <span className="admin__label">UTM Medium</span>
              <input name="utmMedium" className="admin__input" dir="ltr" defaultValue={platform.utmMedium} />
            </label>
            <label className="admin__field">
              <span className="admin__label">UTM Campaign</span>
              <input name="utmCampaign" className="admin__input" dir="ltr" defaultValue={platform.utmCampaign} />
            </label>
            <label className="admin__field">
              <span className="admin__label">UTM Content</span>
              <input name="utmContent" className="admin__input" dir="ltr" defaultValue={platform.utmContent} />
            </label>
          </div>

          <div className="admin__grid">
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"نقطة API الرسمية"} en={"Official API Endpoint"} both={"نقطة API الرسمية · Official API Endpoint"} /></span>
              <input name="apiEndpoint" type="url" className="admin__input" dir="ltr" defaultValue={platform.apiEndpoint} placeholder="https://api.partner.com/v1" />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminText ar={"بادئة متغيرات الخادم"} en={"Server Env Prefix"} both={"بادئة متغيرات الخادم · Server Env Prefix"} /></span>
              <input name="apiEnvPrefix" className="admin__input" dir="ltr" defaultValue={platform.apiEnvPrefix} placeholder="DELIVERECT" />
            </label>
            <label className="admin__field">
              <span className="admin__label"><AdminLabel value={"ملاحظات الاتفاقية"} /></span>
              <input name="notes" className="admin__input" defaultValue={platform.notes} />
            </label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', fontSize: '0.84rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <input type="checkbox" name="menuSyncEnabled" defaultChecked={platform.menuSyncEnabled} /><AdminLabel value={"مزامنة المنيو (Menu Sync)"} /></label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <input type="checkbox" name="orderSyncEnabled" defaultChecked={platform.orderSyncEnabled} /><AdminLabel value={"مزامنة الطلبات (Order Sync)"} /></label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <input type="checkbox" name="settlementSyncEnabled" defaultChecked={platform.settlementSyncEnabled} /><AdminLabel value={"مطابقة التسويات (Settlement Reconciliation)"} /></label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
            <button type="submit" className="admin__button" disabled={saving}>
              {saving ? <AdminLabel value={"جارٍ الحفظ…"} /> : `حفظ إعدادات ${platform.meta.nameAr}`}
            </button>
            <a href={platform.qrDownloadUrl} className="admin__button admin__button--secondary"><AdminLabel value={"تنزيل رمز QR للرابط المتتبع"} /></a>
            <a
              href={`/admin/businesses/${businessId}/channel-pricing/export?channel=${encodeURIComponent(platform.channel)}&format=csv&template=partner`}
              className="admin__button admin__button--secondary"
            ><AdminLabel value={"تصدير قالب CSV"} /></a>
            <a
              href={`/admin/businesses/${businessId}/channel-pricing/export?channel=${encodeURIComponent(platform.channel)}&format=xlsx&template=partner`}
              className="admin__button admin__button--secondary"
            ><AdminLabel value={"تصدير قالب Excel"} /></a>
          </div>

          {saveState.message ? <p role="status" className="v2-badge v2-badge--ok">{saveState.message}</p> : null}
          {saveState.error ? <p role="alert" className="v2-badge v2-badge--danger">{saveState.error}</p> : null}
        </form>

        <div className="admin__card" style={{ gap: '0.5rem' }}>
          <div style={{ fontSize: '0.8rem' }}>
            <strong><AdminLabel value={"رابط الطلب المتتبع (Click & UTM Tracking):"} /></strong>{' '}
            <code dir="ltr">{platform.trackedLink}</code>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            {(['MENU_SYNC', 'ORDER_SYNC', 'SETTLEMENT_RECONCILIATION'] as const).map((op) => (
              <form
                key={op}
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData();
                  fd.set('channel', platform.channel);
                  fd.set('branchId', branchId ?? '');
                  fd.set('operation', op);
                  startTransition(() => submitSync(fd));
                }}
              >
                <button type="submit" className="admin__button admin__button--secondary" disabled={syncing}>
                  {op === 'MENU_SYNC'
                    ? <AdminLabel value={"تشغيل مزامنة المنيو"} />
                    : op === 'ORDER_SYNC'
                      ? <AdminLabel value={"تشغيل مزامنة الطلبات"} />
                      : <AdminLabel value={"مطابقة التسويات"} />}
                </button>
              </form>
            ))}
          </div>
          {syncState.message ? <p role="status" className="v2-badge v2-badge--ok">{syncState.message}</p> : null}
          {syncState.error ? <p role="alert" className="v2-badge v2-badge--warn">{syncState.error}</p> : null}
        </div>
      </div>
    </details>
  );
}

export function BranchItemChannelOverrideForm({
  businessId,
  branchId,
  branchName,
  items,
  channels,
}: {
  businessId: string;
  branchId: string;
  branchName: string;
  items: { id: string; itemCode: string; nameAr: string }[];
  channels: readonly string[];
}) {
  const [state, submit, pending] = useActionState<ActionState, FormData>(
    saveBranchChannelItemOverrideAction.bind(null, businessId),
    {},
  );

  return (
    <form
      className="admin__panel"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => submit(fd));
      }}
    >
      <h2 className="admin__panel-title"><AdminLabel value={"تسعير وتوفر مستقل لأصناف فرع: "} />{branchName}</h2>
      <p className="admin__subtitle"><AdminLabel value={"يُطبَّق التعديل على هذا الفرع والقناة المحددة فقط دون تغيير سعر المنيو الأساسي أو أسعار الفروع الأخرى."} /></p>
      <input type="hidden" name="branchId" value={branchId} />
      <div className="admin__grid">
        <label className="admin__field">
          <span className="admin__label"><AdminLabel value={"القناة"} /></span>
          <select name="channel" className="admin__select" dir="ltr">
            {channels.map((ch) => (
              <option key={ch} value={ch}>{ch}</option>
            ))}
          </select>
        </label>
        <label className="admin__field">
          <span className="admin__label"><AdminLabel value={"الصنف"} /></span>
          <select name="itemId" className="admin__select">
            {items.map((item) => (
              <option key={item.id} data-preview-key={item.itemCode} value={item.id}>{item.nameAr} ({item.itemCode})</option>
            ))}
          </select>
        </label>
        <label className="admin__field">
          <span className="admin__label"><AdminLabel value={"سعر الفرع في القناة"} /></span>
          <input name="price" className="admin__input" dir="ltr" inputMode="decimal" placeholder="45" />
        </label>
        <label className="admin__field">
          <span className="admin__label"><AdminLabel value={"خصم / مساهمة عروض"} /></span>
          <input name="discount" className="admin__input" dir="ltr" inputMode="decimal" placeholder="0" />
        </label>
      </div>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        <input type="checkbox" name="available" defaultChecked /><AdminLabel value={"متاح للطلب في هذا الفرع على هذه القناة"} /></label>
      <div>
        <button type="submit" className="admin__button" disabled={pending}>
          {pending ? <AdminLabel value={"جارٍ الحفظ…"} /> : <AdminLabel value={"حفظ تخصيص الفرع"} />}
        </button>
      </div>
      {state.message ? <p role="status" className="v2-badge v2-badge--ok">{state.message}</p> : null}
      {state.error ? <p role="alert" className="v2-badge v2-badge--danger">{state.error}</p> : null}
    </form>
  );
}

export function CustomPlatformCreateForm({
  businessId,
  branchId,
}: {
  businessId: string;
  branchId: string | null;
}) {
  const [state, submit, pending] = useActionState<ActionState, FormData>(
    saveBranchChannelConfigAction.bind(null, businessId),
    {},
  );

  return (
    <AdminAttributes><form
      className="admin__panel admin__form"
      aria-label="إضافة منصة توصيل مخصصة"
      onSubmit={(event) => {
        event.preventDefault();
        const fd = new FormData(event.currentTarget);
        startTransition(() => submit(fd));
      }}
    >
      <input type="hidden" name="branchId" value={branchId ?? ''} />
      <input type="hidden" name="isCustomPlatform" value="true" />
      <input type="hidden" name="isEnabled" value="true" />
      <input type="hidden" name="showOnStorefront" value="true" />

      <h3 className="admin__panel-title"><AdminText ar={"إضافة منصة توصيل مخصصة"} en={"Add Custom Delivery Platform"} both={"إضافة منصة توصيل مخصصة · Add Custom Delivery Platform"} /></h3>
      <p className="admin__subtitle"><AdminLabel value={"أضف أي تطبيق توصيل إقليمي أو منصة محلية إضافية بعمولة ورابط طلب وتتبع نقرات ورمز QR مستقل لهذا "} />{branchId ? <AdminLabel value={"الفرع"} /> : <AdminLabel value={"المطعم"} />}.
      </p>
      <div className="admin__grid">
        <label className="admin__field">
          <span className="admin__label"><AdminText ar={"المعرّف / الاسم (إنجليزي)"} en={"Channel Key"} both={"المعرّف / الاسم (إنجليزي) · Channel Key"} /></span>
          <input name="channel" required className="admin__input" dir="ltr" placeholder="e.g. Shgardi or Marsool-Local" />
        </label>
        <label className="admin__field">
          <span className="admin__label"><AdminLabel value={"الاسم المعروض (عربي)"} /></span>
          <AdminAttributes><input name="displayNameAr" required className="admin__input" placeholder="مثال: شقردي" /></AdminAttributes>
        </label>
        <label className="admin__field">
          <span className="admin__label"><AdminLabel value={"Display Name (English)"} /></span>
          <input name="displayNameEn" className="admin__input" dir="ltr" placeholder="Shgardi" />
        </label>
        <label className="admin__field">
          <span className="admin__label"><AdminText ar={"رابط الطلب"} en={"Ordering URL"} both={"رابط الطلب · Ordering URL"} /></span>
          <input name="orderingUrl" type="url" className="admin__input" dir="ltr" placeholder="https://..." />
        </label>
        <label className="admin__field">
          <span className="admin__label"><AdminText ar={"نسبة العمولة (%)"} en={"Commission"} both={"نسبة العمولة (%) · Commission"} /></span>
          <input name="commission" className="admin__input" dir="ltr" inputMode="decimal" defaultValue="18" />
        </label>
        <label className="admin__field">
          <span className="admin__label"><AdminText ar={"ضريبة الرسوم (%)"} en={"VAT on Fees"} both={"ضريبة الرسوم (%) · VAT on Fees"} /></span>
          <input name="feeTax" className="admin__input" dir="ltr" inputMode="decimal" defaultValue="15" />
        </label>
      </div>
      <div>
        <button type="submit" className="admin__button" disabled={pending}>
          {pending ? <AdminLabel value={"جارٍ الإضافة…"} /> : <AdminLabel value={"إضافة المنصة المخصصة"} />}
        </button>
      </div>
      {state.message ? <p role="status" className="v2-badge v2-badge--ok">{state.message}</p> : null}
      {state.error ? <p role="alert" className="v2-badge v2-badge--danger">{state.error}</p> : null}
    </form></AdminAttributes>
  );
}

