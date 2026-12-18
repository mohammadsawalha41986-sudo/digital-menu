'use client';

import { startTransition, useActionState, useState } from 'react';
import {
  listNorivaV5Themes,
  type NorivaV5ThemeKey,
} from '@/design/noriva-v5-themes';
import { STOREFRONT_CONTROLS } from '@/templates/street-food/sabah/storefront-config';
import type { ActionState } from '@/server/admin/actions';
import type { VisualStudioSnapshot } from '@/server/admin/visual-studio';
import {
  applyVisualStudioPresetAction,
  discardVisualStudioDraftAction,
  publishVisualStudioAction,
  restoreVisualStudioVersionAction,
  saveVisualStudioDraftAction,
} from '@/server/admin/visual-studio-actions';

const THEMES = listNorivaV5Themes();

interface VersionRow {
  id: string;
  versionNumber: number;
  label: string | null;
  themePreset: string;
  createdAt: string;
}

export function NorivaVisualStudio({
  businessId,
  publicId,
  live,
  draft,
  hasDraft,
  draftUpdatedAt,
  publishedVersion,
  versions,
}: {
  businessId: string;
  publicId: string;
  live: VisualStudioSnapshot;
  draft: VisualStudioSnapshot | null;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
  publishedVersion: number;
  versions: VersionRow[];
}) {
  const working = draft ?? live;

  const [device, setDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const [previewLang, setPreviewLang] = useState<'ar' | 'en'>('ar');
  const [previewSource, setPreviewSource] = useState<'draft' | 'live'>(hasDraft ? 'draft' : 'live');
  const [previewTone, setPreviewTone] = useState<'auto' | 'light' | 'dark'>('auto');
  const [previewThemeOverride, setPreviewThemeOverride] = useState<NorivaV5ThemeKey | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [presetState, submitPreset, applyingPreset] = useActionState<ActionState, FormData>(
    applyVisualStudioPresetAction.bind(null, businessId),
    {},
  );
  const [draftState, submitDraft, savingDraft] = useActionState<ActionState, FormData>(
    saveVisualStudioDraftAction.bind(null, businessId),
    {},
  );
  const [publishState, submitPublish, publishing] = useActionState<ActionState, FormData>(
    publishVisualStudioAction.bind(null, businessId),
    {},
  );
  const [discardState, submitDiscard, discarding] = useActionState<ActionState, FormData>(
    discardVisualStudioDraftAction.bind(null, businessId),
    {},
  );
  const [restoreState, submitRestore, restoring] = useActionState<ActionState, FormData>(
    restoreVisualStudioVersionAction.bind(null, businessId),
    {},
  );

  const iframeWidth = device === 'mobile' ? 390 : device === 'tablet' ? 768 : 1180;
  const previewParams = new URLSearchParams({
    lang: previewLang,
    ...(previewSource === 'draft' ? { draft: '1' } : {}),
    ...(previewThemeOverride ? { v5Theme: previewThemeOverride } : {}),
    ...(previewTone !== 'auto' ? { previewTone } : {}),
    r: String(reloadNonce),
  });
  const previewSrc = `/admin/preview/${businessId}?${previewParams.toString()}`;

  return (
    <section className="admin__panel" aria-labelledby="noriva-visual-studio-title" data-v5-visual-studio="">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem' }}>
        <div>
          <h2 id="noriva-visual-studio-title" className="admin__panel-title" style={{ marginBottom: '0.25rem' }}>
            NORIVA Visual Studio V5 · استوديو القوالب والمعاينة والنشر
          </h2>
          <p className="admin__hint" style={{ margin: 0 }}>
            الإصدار المنشور حالياً: <strong>v{publishedVersion}</strong> · القالب النشط:{' '}
            <strong>{live.storefrontConfig.themePreset}</strong>{' '}
            {hasDraft ? (
              <span className="v2-badge v2-badge--warn">
                توجد مسودة غير منشورة ({draftUpdatedAt ? new Date(draftUpdatedAt).toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' }) : ''})
              </span>
            ) : (
              <span className="v2-badge v2-badge--ok">متطابق مع المنشور</span>
            )}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              startTransition(() => {
                submitPublish(fd);
                setPreviewThemeOverride(null);
                setPreviewSource('live');
                setReloadNonce((n) => n + 1);
              });
            }}
            style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}
          >
            <input
              name="label"
              className="admin__input"
              placeholder="وصف الإصدار (اختياري)"
              style={{ maxWidth: '13rem' }}
            />
            <button type="submit" className="admin__button" disabled={publishing}>
              {publishing ? 'جارٍ النشر…' : 'نشر على المنيو الحي · Publish'}
            </button>
          </form>

          {hasDraft ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData();
                startTransition(() => {
                  submitDiscard(fd);
                  setPreviewSource('live');
                  setReloadNonce((n) => n + 1);
                });
              }}
            >
              <button type="submit" className="admin__button admin__button--secondary" disabled={discarding}>
                تجاهل المسودة · Discard Draft
              </button>
            </form>
          ) : null}
        </div>
      </div>

      {presetState.message ? <p role="status" className="v2-badge v2-badge--ok" style={{ marginBottom: '0.6rem' }}>{presetState.message}</p> : null}
      {draftState.message ? <p role="status" className="v2-badge v2-badge--ok" style={{ marginBottom: '0.6rem' }}>{draftState.message}</p> : null}
      {publishState.message ? <p role="status" className="v2-badge v2-badge--ok" style={{ marginBottom: '0.6rem' }}>{publishState.message}</p> : null}
      {discardState.message ? <p role="status" className="v2-badge v2-badge--ok" style={{ marginBottom: '0.6rem' }}>{discardState.message}</p> : null}
      {restoreState.message ? <p role="status" className="v2-badge v2-badge--ok" style={{ marginBottom: '0.6rem' }}>{restoreState.message}</p> : null}
      {presetState.error || draftState.error || publishState.error || discardState.error || restoreState.error ? (
        <p role="alert" className="v2-badge v2-badge--danger" style={{ marginBottom: '0.6rem' }}>
          {presetState.error || draftState.error || publishState.error || discardState.error || restoreState.error}
        </p>
      ) : null}

      {/* 1. 10 Premium Themes Gallery */}
      <div style={{ marginBottom: '1.25rem' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.5rem' }}>
          1 · مكتبة القوالب العالمية (10 قوالب قابلة للتخصيص · NORIVA Premium Themes)
        </h3>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: '0.75rem',
          }}
          data-v5-theme-gallery=""
        >
          {THEMES.map((theme) => {
            const isSelected = working.storefrontConfig.themePreset === theme.key;
            const isPreviewing = previewThemeOverride === theme.key;
            return (
              <div
                key={theme.key}
                data-v5-theme-card={theme.key}
                style={{
                  border: isSelected
                    ? '2px solid #065f46'
                    : isPreviewing
                      ? '2px solid #d97706'
                      : '1px solid #d1d5db',
                  borderRadius: '14px',
                  padding: '0.75rem',
                  background: '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                {/* Live color swatch bar */}
                <div style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                  <span style={{ width: '1.5rem', height: '1.5rem', borderRadius: '6px', background: theme.colors.colorPrimary, border: '1px solid #cbd5e1' }} title="Primary" />
                  <span style={{ width: '1.5rem', height: '1.5rem', borderRadius: '6px', background: theme.colors.colorAccent, border: '1px solid #cbd5e1' }} title="Accent" />
                  <span style={{ width: '1.5rem', height: '1.5rem', borderRadius: '6px', background: theme.colors.menuPage, border: '1px solid #cbd5e1' }} title="Page" />
                  <span style={{ width: '1.5rem', height: '1.5rem', borderRadius: '6px', background: theme.colors.menuCard, border: '1px solid #cbd5e1' }} title="Card" />
                  <span className="v2-badge" style={{ marginInlineStart: 'auto', fontSize: '0.7rem' }}>
                    {theme.tone === 'dark' ? 'داكن · Dark' : 'فاتح · Light'}
                  </span>
                </div>
                <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>{theme.nameAr}</strong>
                <p style={{ margin: 0, fontSize: '0.76rem', color: '#475569', lineHeight: 1.4 }}>
                  {theme.taglineAr}
                </p>
                <p style={{ margin: 0, fontSize: '0.72rem', color: '#0f766e', fontWeight: 700 }}>
                  مناسب لـ: {theme.recommendedForAr}
                </p>
                <div style={{ display: 'flex', gap: '0.35rem', marginTop: 'auto', paddingTop: '0.35rem' }}>
                  <button
                    type="button"
                    className="admin__button admin__button--secondary"
                    style={{ fontSize: '0.75rem', padding: '0.35rem 0.6rem', flex: 1 }}
                    onClick={() => {
                      setPreviewThemeOverride(theme.key);
                      setPreviewTone('auto');
                      setReloadNonce((n) => n + 1);
                    }}
                  >
                    معاينة · Preview
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      startTransition(() => {
                        submitPreset(fd);
                        setPreviewThemeOverride(null);
                        setPreviewSource('draft');
                        setReloadNonce((n) => n + 1);
                      });
                    }}
                    style={{ flex: 1 }}
                  >
                    <input type="hidden" name="presetKey" value={theme.key} />
                    <button
                      type="submit"
                      className="admin__button"
                      disabled={applyingPreset}
                      style={{ fontSize: '0.75rem', padding: '0.35rem 0.6rem', width: '100%' }}
                    >
                      {isSelected ? 'مختار ✓' : 'تطبيق كمسودة'}
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Fine-Grained Layout, Geometry, Smart Selling & Draft Controls */}
      <form
        className="admin__form"
        style={{ marginBottom: '1.25rem', padding: '1rem', borderRadius: '14px', border: '1px solid #e2e8f0', background: '#f8fafc' }}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => {
            submitDraft(fd);
            setPreviewThemeOverride(null);
            setPreviewSource('draft');
            setReloadNonce((n) => n + 1);
          });
        }}
      >
        <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.6rem' }}>
          2 · تخصيص التخطيط والبيع الذكي وحفظ المسودة (Draft Controls)
        </h3>
        <input type="hidden" name="themePreset" value={working.storefrontConfig.themePreset} />

        <div className="admin__grid">
          <label className="admin__field">
            <span className="admin__label">شكل عرض الأقسام · Category Style</span>
            <select name="categoryStyle" className="admin__select" defaultValue={working.storefrontConfig.categoryStyle}>
              <option value="circles">صور دائرية (Circular Visual Rail)</option>
              <option value="tiles">بطاقات مصورة شبكية (Visual Tiles)</option>
              <option value="pills">أزرار كبسولية (Compact Pills)</option>
            </select>
          </label>

          <label className="admin__field">
            <span className="admin__label">شكل بطاقات الأصناف · Card Style</span>
            <select name="cardStyle" className="admin__select" defaultValue={working.storefrontConfig.cardStyle}>
              <option value="elevated">مرتفعة بظل ناعم · Elevated</option>
              <option value="bordered">إطار واضح · Bordered</option>
              <option value="glass">زجاجي شفاف · Glass</option>
              <option value="minimal">بسيط · Minimal</option>
            </select>
          </label>

          <label className="admin__field">
            <span className="admin__label">شكل الأزرار · Button Geometry</span>
            <select name="buttonStyle" className="admin__select" defaultValue={working.storefrontConfig.buttonStyle}>
              <option value="pill">دائري كبسولي · Pill</option>
              <option value="rounded">حواف ناعمة · Rounded</option>
              <option value="sharp">حواف مستقيمة · Sharp</option>
            </select>
          </label>

          <label className="admin__field">
            <span className="admin__label">تخطيط عرض المنتجات · Default View</span>
            <select name="variantKey" className="admin__select" defaultValue={working.variantKey}>
              <option value="a">شبكة بطاقات (Grid View)</option>
              <option value="b">قائمة سريعة (List View)</option>
              <option value="c">صور كبيرة (Large Photo View)</option>
            </select>
          </label>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.45rem', marginTop: '0.75rem' }}>
          {STOREFRONT_CONTROLS.map(({ key, label }) => (
            <label key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem' }}>
              <input type="checkbox" name={key} defaultChecked={working.storefrontConfig[key]} />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div style={{ marginTop: '0.85rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button type="submit" className="admin__button" disabled={savingDraft}>
            {savingDraft ? 'جارٍ حفظ المسودة…' : 'حفظ كمسودة للمعاينة · Save Draft'}
          </button>
          <a
            href={`/m/${publicId}`}
            target="_blank"
            rel="noreferrer"
            className="admin__button admin__button--secondary"
          >
            فتح المنيو الحي (/m/{publicId})
          </a>
        </div>
      </form>

      {/* 3. Multi-Device Live Preview (Mobile / Tablet / Desktop, AR/EN, Light/Dark, Draft/Live) */}
      <div style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>
            3 · المعاينة التفاعلية المباشرة · Live Multi-Device Preview
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            {(['mobile', 'tablet', 'desktop'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`admin__button ${device === d ? '' : 'admin__button--secondary'}`}
                style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
                onClick={() => setDevice(d)}
              >
                {d === 'mobile' ? 'جوال · Mobile' : d === 'tablet' ? 'تابلت · Tablet' : 'كمبيوتر · Desktop'}
              </button>
            ))}
            <button
              type="button"
              className="admin__button admin__button--secondary"
              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
              onClick={() => setPreviewLang((l) => (l === 'ar' ? 'en' : 'ar'))}
            >
              {previewLang === 'ar' ? 'اللغة: العربية (RTL)' : 'Lang: English (LTR)'}
            </button>
            <button
              type="button"
              className="admin__button admin__button--secondary"
              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
              onClick={() =>
                setPreviewTone((t) => (t === 'auto' ? 'light' : t === 'light' ? 'dark' : 'auto'))
              }
            >
              {previewTone === 'auto' ? 'الوضع: تلقائي' : previewTone === 'light' ? 'الوضع: فاتح' : 'الوضع: داكن'}
            </button>
            <button
              type="button"
              className="admin__button admin__button--secondary"
              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
              onClick={() => {
                setPreviewThemeOverride(null);
                setPreviewSource((s) => (s === 'draft' ? 'live' : 'draft'));
              }}
            >
              {previewSource === 'draft' ? 'المصدر: المسودة · Draft' : 'المصدر: المنشور · Live'}
            </button>
          </div>
        </div>

        <div style={{ overflowX: 'auto', padding: '1rem', borderRadius: '16px', background: '#0f172a', textAlign: 'center' }}>
          <iframe
            key={previewSrc}
            src={previewSrc}
            title="NORIVA Visual Studio Live Preview"
            width={iframeWidth}
            height={720}
            style={{
              maxWidth: '100%',
              borderRadius: '18px',
              border: '3px solid #334155',
              background: '#ffffff',
              marginInline: 'auto',
            }}
          />
        </div>
      </div>

      {/* 4. Version History & One-Click Rollback */}
      <div>
        <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.5rem' }}>
          4 · سجل الإصدارات والاستعادة الفورية · Version History &amp; Rollback
        </h3>
        {versions.length === 0 ? (
          <p className="admin__hint">
            لم يتم تسجيل إصدارات منشورة بعد. عند أول نشر سيُحفظ الإصدار الأصلي تلقائياً كـ v1 لضمان إمكانية الاستعادة الفورية.
          </p>
        ) : (
          <div className="admin__table-scroll">
            <table className="admin__table">
              <thead>
                <tr>
                  <th>الإصدار</th>
                  <th>القالب</th>
                  <th>الوصف</th>
                  <th>التاريخ</th>
                  <th>استعادة</th>
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v.id}>
                    <td><strong>v{v.versionNumber}</strong></td>
                    <td><code>{v.themePreset}</code></td>
                    <td>{v.label ?? '—'}</td>
                    <td>{new Date(v.createdAt).toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' })}</td>
                    <td>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const fd = new FormData(e.currentTarget);
                          startTransition(() => {
                            submitRestore(fd);
                            setPreviewSource('live');
                            setReloadNonce((n) => n + 1);
                          });
                        }}
                      >
                        <input type="hidden" name="versionId" value={v.id} />
                        <button
                          type="submit"
                          className="admin__button admin__button--secondary"
                          disabled={restoring}
                          style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
                        >
                          استعادة · Restore
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
