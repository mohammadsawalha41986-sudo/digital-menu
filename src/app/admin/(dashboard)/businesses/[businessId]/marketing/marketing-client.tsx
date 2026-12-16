'use client';

import { startTransition, useActionState } from 'react';
import {
  deleteMarketingAdSpendAction,
  saveMarketingAdSpendAction,
  saveMarketingIntegrationAction,
  verifyMarketingIntegrationAction,
} from '@/server/admin/v2-actions';
import type { ActionState } from '@/server/admin/actions';
import type { MarketingProviderMeta, VerificationStatus } from '@/lib/marketing-integrations';
import { formatMinorAsDecimal } from '@/lib/money';

export interface ProviderCardVM {
  provider: string;
  meta: Omit<MarketingProviderMeta, 'trackingIdPattern'>;
  hasDirectScopeConfig: boolean;
  isEnabled: boolean;
  brandId: string;
  trackingId: string;
  secondaryId: string;
  scriptUrl: string;
  consentRequired: boolean;
  respectDnt: boolean;
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  lastCheckedAt: string | null;
  verificationEvidence: Record<string, unknown> | null;
  notes: string;
  missingEnvVars: string[];
}

const STATUS_LABELS: Record<VerificationStatus, { ar: string; badge: string }> = {
  UNCONFIGURED: { ar: 'غير مهيأ · Unconfigured', badge: '' },
  CONFIGURED: { ar: 'مهيأ بانتظار التحقق · Configured', badge: 'v2-badge--warn' },
  VERIFIED: { ar: 'مُتحقق منه فعلياً · Verified', badge: 'v2-badge--ok' },
  FAILED: { ar: 'فشل التحقق · Failed', badge: 'v2-badge--danger' },
};

export function MarketingProviderCard({
  businessId,
  branchId,
  publicId,
  item,
}: {
  businessId: string;
  branchId: string | null;
  publicId: string;
  item: ProviderCardVM;
}) {
  const [saveState, submitSave, saving] = useActionState<ActionState, FormData>(
    saveMarketingIntegrationAction.bind(null, businessId),
    {},
  );
  const [verifyState, submitVerify, verifying] = useActionState<ActionState, FormData>(
    verifyMarketingIntegrationAction.bind(null, businessId),
    {},
  );

  const badge = STATUS_LABELS[item.verificationStatus];

  return (
    <details className="admin__panel" open={item.isEnabled || item.provider === 'metricool'}>
      <summary style={{ cursor: 'pointer', listStyle: 'none' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 34,
                height: 34,
                borderRadius: 8,
                background: item.meta.brandBg,
                color: item.meta.brandFg,
                fontWeight: 800,
                fontSize: '0.78rem',
              }}
            >
              {item.meta.shortMark}
            </span>
            <div>
              <strong>{item.meta.nameAr}</strong>{' '}
              <span style={{ color: '#4b5563', fontSize: '0.82rem' }}>({item.meta.nameEn})</span>
              <div style={{ fontSize: '0.76rem', color: '#4b5563' }}>{item.meta.descriptionAr}</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
            <span className={`v2-badge ${item.isEnabled ? 'v2-badge--ok' : ''}`}>
              {item.isEnabled ? 'مفعّل · Enabled' : 'معطّل · Disabled'}
            </span>
            <span className={`v2-badge ${badge.badge}`}>{badge.ar}</span>
          </div>
        </div>
      </summary>

      <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {item.provider === 'metricool' ? (
          <div className="v2-alert v2-alert--info">
            <strong>آلية التتبع الرسمية لـ Metricool:</strong> يعمل السكربت الرسمي{' '}
            <code dir="ltr">https://tracker.metricool.com/resources/be.js</code> مع{' '}
            <code dir="ltr">beTracker.t({'{ hash }'})</code> فقط على صفحات المنيو العام لهذا المطعم (
            <code dir="ltr">/m/{publicId}</code>) مع احترام إعدادات الخصوصية والموافقة، ولا يُحمَّل أبداً على لوحة الإدارة أو المطاعم الأخرى.
          </div>
        ) : null}

        {item.missingEnvVars.length > 0 ? (
          <div className="v2-alert v2-alert--warn">
            <strong>متطلبات الربط الرسمي عبر الخادم:</strong> لتفعيل Cloud API الرسمي يلزم تهيئة المتغيرات:{' '}
            <code dir="ltr">{item.missingEnvVars.join(', ')}</code>
          </div>
        ) : null}

        <form
          className="admin__form"
          aria-label={`إعداد تكامل ${item.meta.nameEn}`}
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => submitSave(fd));
          }}
        >
          <input type="hidden" name="provider" value={item.provider} />
          <input type="hidden" name="branchId" value={branchId ?? ''} />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
              <input type="checkbox" name="isEnabled" defaultChecked={item.isEnabled} />
              تفعيل {item.meta.nameEn} على المنيو العام لهذا {branchId ? 'الفرع' : 'المطعم'}
            </label>
            {item.meta.officialScriptUrl ? (
              <>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input type="checkbox" name="consentRequired" defaultChecked={item.consentRequired} />
                  طلب موافقة الزائر قبل تحميل السكربت (الخصوصية)
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input type="checkbox" name="respectDnt" defaultChecked={item.respectDnt} />
                  احترام إشارة عدم التتبع (Do Not Track)
                </label>
              </>
            ) : null}
          </div>

          <div className="admin__grid">
            {item.meta.brandIdLabelAr ? (
              <label className="admin__field">
                <span className="admin__label">
                  {item.meta.brandIdLabelAr} · {item.meta.brandIdLabelEn}
                </span>
                <input
                  name="brandId"
                  className="admin__input"
                  dir="ltr"
                  defaultValue={item.brandId}
                  placeholder={item.meta.brandIdPlaceholder}
                />
              </label>
            ) : null}

            <label className="admin__field">
              <span className="admin__label">
                {item.meta.trackingIdLabelAr} · {item.meta.trackingIdLabelEn}
              </span>
              <input
                name="trackingId"
                className="admin__input"
                dir="ltr"
                defaultValue={item.trackingId}
                placeholder={item.meta.trackingIdPlaceholder}
              />
            </label>

            {item.meta.secondaryIdLabelAr ? (
              <label className="admin__field">
                <span className="admin__label">
                  {item.meta.secondaryIdLabelAr} · {item.meta.secondaryIdLabelEn}
                </span>
                <input
                  name="secondaryId"
                  className="admin__input"
                  dir="ltr"
                  defaultValue={item.secondaryId}
                  placeholder={item.meta.secondaryIdPlaceholder}
                />
              </label>
            ) : null}

            {item.meta.officialScriptUrl ? (
              <label className="admin__field">
                <span className="admin__label">رابط السكربت الرسمي · Official Script URL</span>
                <input
                  name="scriptUrl"
                  type="url"
                  className="admin__input"
                  dir="ltr"
                  defaultValue={item.scriptUrl}
                  placeholder={item.meta.officialScriptUrl}
                />
              </label>
            ) : null}
          </div>

          <label className="admin__field">
            <span className="admin__label">ملاحظات · Notes</span>
            <input name="notes" className="admin__input" defaultValue={item.notes} placeholder="ملاحظات تشغيلية أو اسم الحساب" />
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
            <button type="submit" className="admin__button" disabled={saving}>
              {saving ? 'جارٍ الحفظ…' : `حفظ إعدادات ${item.meta.nameEn}`}
            </button>
          </div>
          {saveState.message ? <p role="status" className="v2-badge v2-badge--ok">{saveState.message}</p> : null}
          {saveState.error ? <p role="alert" className="v2-badge v2-badge--danger">{saveState.error}</p> : null}
        </form>

        {/* Honest Live Verification Trigger */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => submitVerify(fd));
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}
        >
          <input type="hidden" name="provider" value={item.provider} />
          <input type="hidden" name="branchId" value={branchId ?? ''} />
          <button type="submit" className="admin__button admin__button--secondary" disabled={verifying}>
            {verifying ? 'جارٍ الفحص الفعلي…' : `فحص والتحقق الفعلي من ${item.meta.nameEn}`}
          </button>
          {item.lastCheckedAt ? (
            <span style={{ fontSize: '0.78rem', color: '#4b5563' }} dir="ltr">
              Last checked: {item.lastCheckedAt.slice(0, 19).replace('T', ' ')} UTC
            </span>
          ) : null}
        </form>
        {verifyState.message ? <p role="status" className="v2-badge v2-badge--ok">{verifyState.message}</p> : null}
        {verifyState.error ? <p role="alert" className="v2-badge v2-badge--warn">{verifyState.error}</p> : null}
      </div>
    </details>
  );
}

export function AdSpendLoggerPanel({
  businessId,
  branchId,
  currency,
  spends,
}: {
  businessId: string;
  branchId: string | null;
  currency: string;
  spends: {
    id: string;
    provider: string;
    campaignName: string;
    utmCampaign: string | null;
    periodStart: string;
    periodEnd: string;
    spendMinor: number;
    currency: string;
    source: string;
  }[];
}) {
  const [state, submit, pending] = useActionState<ActionState, FormData>(
    saveMarketingAdSpendAction.bind(null, businessId),
    {},
  );
  const [delState, submitDel, deleting] = useActionState<ActionState, string>(
    (_prev, spendId) => deleteMarketingAdSpendAction(businessId, spendId),
    {},
  );

  const today = new Date().toISOString().slice(0, 10);

  return (
    <section className="admin__panel">
      <h2 className="admin__panel-title">الإنفاق الإعلاني الفعلي لحساب ROAS · Verified Ad Spend Ledger</h2>
      <p className="admin__subtitle">
        أدخل الإنفاق الإعلاني الفعلي لكل حملة (من لوحة Google Ads / Meta / TikTok / Snapchat). لا يتم احتساب ROAS إلا عند توفر إنفاق فعلي وإيرادات طلبات مؤكدة.
      </p>

      <form
        className="admin__form"
        aria-label="تسجيل إنفاق إعلاني فعلي"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => submit(fd));
        }}
      >
        <input type="hidden" name="branchId" value={branchId ?? ''} />
        <div className="admin__grid">
          <label className="admin__field">
            <span className="admin__label">المنصة الإعلانية</span>
            <select name="provider" className="admin__select" defaultValue="meta_pixel">
              <option value="google_ads">Google Ads</option>
              <option value="meta_pixel">Meta (Instagram / Facebook)</option>
              <option value="tiktok_pixel">TikTok Ads</option>
              <option value="snapchat_pixel">Snapchat Ads</option>
              <option value="metricool">Metricool Campaign</option>
              <option value="other">أخرى · Other</option>
            </select>
          </label>
          <label className="admin__field">
            <span className="admin__label">اسم الحملة</span>
            <input name="campaignName" required className="admin__input" placeholder="مثال: حملة الغداء الرياض" />
          </label>
          <label className="admin__field">
            <span className="admin__label">utm_campaign (اختياري)</span>
            <input name="utmCampaign" className="admin__input" dir="ltr" placeholder="lunch_riyadh_q4" />
          </label>
          <label className="admin__field">
            <span className="admin__label">الإنفاق الفعلي ({currency})</span>
            <input name="spendMajor" required className="admin__input" dir="ltr" inputMode="decimal" placeholder="1500" />
          </label>
          <label className="admin__field">
            <span className="admin__label">من تاريخ</span>
            <input name="periodStart" type="date" required className="admin__input" dir="ltr" defaultValue={today} />
          </label>
          <label className="admin__field">
            <span className="admin__label">إلى تاريخ</span>
            <input name="periodEnd" type="date" required className="admin__input" dir="ltr" defaultValue={today} />
          </label>
        </div>
        <div>
          <button type="submit" className="admin__button" disabled={pending}>
            {pending ? 'جارٍ التسجيل…' : 'تسجيل الإنفاق الفعلي'}
          </button>
        </div>
        {state.message ? <p role="status" className="v2-badge v2-badge--ok">{state.message}</p> : null}
        {state.error ? <p role="alert" className="v2-badge v2-badge--danger">{state.error}</p> : null}
        {delState.message ? <p role="status" className="v2-badge v2-badge--ok">{delState.message}</p> : null}
      </form>

      {spends.length > 0 ? (
        <div className="admin__table-scroll" style={{ marginTop: '1rem' }}>
          <table className="admin__table">
            <thead>
              <tr>
                <th>المنصة</th>
                <th>الحملة</th>
                <th>UTM</th>
                <th>الفترة</th>
                <th>الإنفاق الفعلي</th>
                <th>المصدر</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {spends.map((s) => (
                <tr key={s.id}>
                  <td dir="ltr">{s.provider}</td>
                  <td>{s.campaignName}</td>
                  <td dir="ltr">{s.utmCampaign ?? '—'}</td>
                  <td dir="ltr">
                    {s.periodStart} → {s.periodEnd}
                  </td>
                  <td className="admin__numeric">
                    {formatMinorAsDecimal(s.spendMinor, s.currency)} {s.currency}
                  </td>
                  <td dir="ltr">{s.source}</td>
                  <td>
                    <button
                      type="button"
                      className="admin__button admin__button--secondary"
                      disabled={deleting}
                      onClick={() => startTransition(() => submitDel(s.id))}
                    >
                      حذف
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
