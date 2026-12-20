'use client';

import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { startTransition, useActionState, useState } from 'react';
import {
  listNorivaV5Themes,
  type NorivaV5ThemeKey,
} from '@/design/noriva-v5-themes';
import { STOREFRONT_CONTROLS, NORIVA_PAGE_SECTIONS, PROMOTION_PAGE_SLOTS, readPageSectionOrder } from '@/templates/street-food/sabah/storefront-config';
import type { ActionState } from '@/server/admin/actions';
import type { VisualStudioSnapshot } from '@/server/admin/visual-studio';
import {
  applyVisualStudioPresetAction,
  discardVisualStudioDraftAction,
  publishVisualStudioAction,
  restoreVisualStudioVersionAction,
  saveVisualStudioDraftAction,
} from '@/server/admin/visual-studio-actions';

import { CategoryNavigationFields } from './category-navigation-fields';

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
  promotionOffers, promotionCategories, previewBranches, legacySectionOrder,
}: {
  businessId: string;
  publicId: string;
  live: VisualStudioSnapshot;
  draft: VisualStudioSnapshot | null;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
  publishedVersion: number;
  versions: VersionRow[];
  promotionOffers: { key: string; titleAr: string; state: string; placement: string }[];
  promotionCategories: { key: string; name: string }[];
  previewBranches: { key: string; name: string }[];
  legacySectionOrder: string[];
}) {
  const working = draft ?? live;

  const [device, setDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');
  const [previewCampaign, setPreviewCampaign] = useState('');
  const [previewBranch, setPreviewBranch] = useState('');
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
    ...(previewBranch ? { branch: previewBranch } : {}),
    ...(previewCampaign ? { campaign: previewCampaign } : {}),
    r: [reloadNonce, draftUpdatedAt ?? '', publishedVersion].join('-'),
  });
  const previewSrc = `/admin/preview/${businessId}?${previewParams.toString()}`;

  return (
    <section className="admin__panel noriva-studio" aria-labelledby="noriva-visual-studio-title" data-v5-visual-studio="">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', marginBottom: '1rem' }}>
        <div>
          <h2 id="noriva-visual-studio-title" className="admin__panel-title" style={{ marginBottom: '0.25rem' }}><AdminText ar={"استوديو التصميم والمعاينة"} en={"NORIVA Visual Studio"} both={"NORIVA Visual Studio · استوديو التصميم والمعاينة"} /></h2>
          <p className="admin__hint" style={{ margin: 0 }}><AdminLabel value={"الإصدار المنشور حالياً: "} /><strong>v{publishedVersion}</strong><AdminLabel value={" · القالب النشط:"} />{' '}
            <strong>{live.storefrontConfig.themePreset}</strong>{' '}
            {hasDraft ? (
              <span className="v2-badge v2-badge--warn"><AdminLabel value={"توجد مسودة غير منشورة ("} />{draftUpdatedAt ? new Date(draftUpdatedAt).toLocaleString('en-GB', { timeZone: 'Asia/Riyadh' }) : ''})
              </span>
            ) : (
              <span className="v2-badge v2-badge--ok"><AdminLabel value={"متطابق مع المنشور"} /></span>
            )}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!hasDraft || !window.confirm('هل راجعت المسودة؟ سيتم نشر التصميم للعملاء.')) return;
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
            <AdminAttributes><input
              name="label"
              className="admin__input"
              placeholder="وصف الإصدار (اختياري)"
              style={{ maxWidth: '13rem' }}
            /></AdminAttributes>
            <button type="submit" className="admin__button" disabled={publishing || !hasDraft || savingDraft || applyingPreset}>
              {publishing ? <AdminLabel value={"جارٍ النشر…"} /> : <AdminLabel value={"نشر على المنيو الحي · Publish"} />}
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
              <button type="submit" className="admin__button admin__button--secondary" disabled={discarding}><AdminText ar={"تجاهل المسودة"} en={"Discard Draft"} both={"تجاهل المسودة · Discard Draft"} /></button>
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

      <div className="noriva-studio__workspace">
      {/* 1. 10 Premium Themes Gallery */}
      <div className="noriva-studio__themes" style={{ marginBottom: '1.25rem' }}>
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
                  <AdminAttributes><span style={{ width: '1.5rem', height: '1.5rem', borderRadius: '6px', background: theme.colors.colorPrimary, border: '1px solid #cbd5e1' }} title="Primary" /></AdminAttributes>
                  <AdminAttributes><span style={{ width: '1.5rem', height: '1.5rem', borderRadius: '6px', background: theme.colors.colorAccent, border: '1px solid #cbd5e1' }} title="Accent" /></AdminAttributes>
                  <AdminAttributes><span style={{ width: '1.5rem', height: '1.5rem', borderRadius: '6px', background: theme.colors.menuPage, border: '1px solid #cbd5e1' }} title="Page" /></AdminAttributes>
                  <AdminAttributes><span style={{ width: '1.5rem', height: '1.5rem', borderRadius: '6px', background: theme.colors.menuCard, border: '1px solid #cbd5e1' }} title="Card" /></AdminAttributes>
                  <span className="v2-badge" style={{ marginInlineStart: 'auto', fontSize: '0.7rem' }}>
                    {theme.tone === 'dark' ? <AdminLabel value={"داكن · Dark"} /> : <AdminLabel value={"فاتح · Light"} />}
                  </span>
                </div>
                <strong style={{ fontSize: '0.88rem', color: '#0f172a' }}>{theme.nameAr}</strong>
                <p style={{ margin: 0, fontSize: '0.76rem', color: '#475569', lineHeight: 1.4 }}>
                  {theme.taglineAr}
                </p>
                <p style={{ margin: 0, fontSize: '0.72rem', color: '#0f766e', fontWeight: 700 }}><AdminLabel value={"مناسب لـ: "} />{theme.recommendedForAr}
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
                  ><AdminLabel value={"معاينة · Preview"} /></button>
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
                      {isSelected ? <AdminLabel value={"مختار ✓"} /> : <AdminLabel value={"تطبيق كمسودة"} />}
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
        className="admin__form noriva-studio__settings"
        key={draftUpdatedAt ?? String(publishedVersion)}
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
        <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.6rem' }}><AdminText ar={"تخصيص التخطيط والبيع الذكي وحفظ المسودة (Draft Controls)"} en={"2"} both={"2 · تخصيص التخطيط والبيع الذكي وحفظ المسودة (Draft Controls)"} /></h3>
        <input type="hidden" name="themePreset" value={working.storefrontConfig.themePreset} />
        <PageSectionOrder key={'order-' + (draftUpdatedAt ?? publishedVersion)}
          initial={working.storefrontConfig.pageSectionOrder ?? readPageSectionOrder(legacySectionOrder) ?? [...NORIVA_PAGE_SECTIONS]} />
        <fieldset className="noriva-studio__promotions" dir="rtl">
          <legend><AdminLabel value={"العروض والبانرات"} /></legend>
          <input type="hidden" name="promotionSettings" value="1" />
          <label className="admin__field"><span><input type="checkbox" name="offerPopupEnabled" defaultChecked={working.storefrontConfig.offerPopupEnabled} /><AdminLabel value={" إظهار عرض عند فتح المنيو"} /></span></label>
          <p className="admin__hint"><AdminLabel value={"يظهر العرض الفعّال مرة واحدة في جلسة التصفح. لا يظهر شيء إذا لم توجد عروض."} /></p>
          <label className="admin__field"><AdminLabel value={"العرض المفضّل"} /><select className="admin__select" name="popupOfferKey" defaultValue={working.storefrontConfig.popupOfferKey ?? ''}>
              <option value=""><AdminLabel value={"تلقائي – أول عرض فعّال"} /></option>
              {promotionOffers.map(offer => <option key={offer.key} value={offer.key}>{offer.titleAr} ({offer.state})</option>)}
            </select>
          </label>
          <label className="admin__field"><span><input type="checkbox" name="promotionBannersEnabled" defaultChecked={working.storefrontConfig.promotionBannersEnabled} /><AdminLabel value={" إظهار بانرات بين الأقسام"} /></span></label>
          {promotionOffers.map(offer => {
            const explicit = working.storefrontConfig.promotionBannerSlots[offer.key];
            const legacy = working.storefrontConfig.promotionBannerAfter[offer.key];
            const chosen = explicit ?? (legacy ? ['category:' + legacy] : offer.placement === 'BANNER' ? ['auto'] : []);
            return <fieldset key={offer.key} className="admin__panel">
              <legend>{offer.titleAr}</legend>
              <input type="hidden" name="promotionSlotOffer" value={offer.key} />
              <p className="admin__hint"><AdminLabel value={"اختر موقعاً أو أكثر. عدم الاختيار يخفي هذا البانر."} /></p>
              <label><input type="checkbox" name={'promotionSlot:' + offer.key} value="auto" defaultChecked={chosen.includes('auto')} /><AdminLabel value={" توزيع تلقائي بين الأقسام"} /></label>
              {PROMOTION_PAGE_SLOTS.map(slot => <label key={slot.key}><input type="checkbox" name={'promotionSlot:' + offer.key} value={slot.key} defaultChecked={chosen.includes(slot.key)} /> {slot.label}</label>)}
              {promotionCategories.map(cat => <label key={cat.key}><input type="checkbox" name={'promotionSlot:' + offer.key} value={'category:' + cat.key} defaultChecked={chosen.includes('category:' + cat.key)} /><AdminLabel value={" بعد "} />{cat.name}</label>)}
            </fieldset>;
          })}
          <a className="admin__button admin__button--secondary" href={'/admin/businesses/' + businessId + '/offers'}><AdminLabel value={"إدارة محتوى العروض"} /></a>
        </fieldset>

        <fieldset className="admin__panel" id="responsive-banner-settings">
          <legend><AdminText ar="عرض البانر المتجاوب" en="Responsive banner display" both="عرض البانر المتجاوب · Responsive banners" /></legend>
          <input type="hidden" name="heroBannerLayoutSettings" value="1" />
          <p className="admin__hint"><AdminText ar="ارفع صورة واحدة. الوضع التلقائي يحافظ على كامل الصورة دون قص أو تمديد، ويضع النصوص والأزرار أسفلها. حدود الارتفاع تقلل المساحات الكبيرة على الشاشات القصيرة." en="Upload one image. Auto fits the complete image without cropping or stretching and places captions and actions below. Height limits keep short screens compact." /></p>
          <div className="admin__grid">
            <label className="admin__field"><AdminText ar="طريقة العرض" en="Display mode" />
              <select className="admin__select" name="heroBannerMode" defaultValue={working.storefrontConfig.heroBannerLayout.mode}>
                <option value="auto">تلقائي دون قص · Auto fit</option>
                <option value="legacy">طريقة العرض السابقة · Previous layout</option>
              </select>
            </label>
            {([['mobileMaxHeight','heroBannerMobileHeight','أقصى ارتفاع للجوال','Mobile max height'],['tabletMaxHeight','heroBannerTabletHeight','أقصى ارتفاع للتابلت','Tablet max height'],['desktopMaxHeight','heroBannerDesktopHeight','أقصى ارتفاع للكمبيوتر','Desktop max height']] as const).map(([key,name,ar,en]) =>
              <label key={key} className="admin__field"><AdminText ar={ar + ' (px)'} en={en + ' (px)'} />
                <input className="admin__input" type="number" name={name} min={160} max={800} step={1} required defaultValue={working.storefrontConfig.heroBannerLayout[key]} />
              </label>)}
          </div>
          <a className="admin__button admin__button--secondary" href={'/admin/businesses/' + businessId + '/banners'}><AdminText ar="رفع وإدارة صور البانر" en="Upload and manage banners" /></a>
        </fieldset>
        <CategoryNavigationFields config={working.storefrontConfig.categoryNavigation} />
        <div className="admin__grid">
          <label className="admin__field">
            <span className="admin__label"><AdminText ar={"شكل عرض الأقسام"} en={"Category Style"} both={"شكل عرض الأقسام · Category Style"} /></span>
            <select name="categoryStyle" className="admin__select" defaultValue={working.storefrontConfig.categoryStyle}>
              <option value="circles"><AdminLabel value={"صور دائرية (Circular Visual Rail)"} /></option>
              <option value="tiles"><AdminLabel value={"بطاقات مصورة شبكية (Visual Tiles)"} /></option>
              <option value="pills"><AdminLabel value={"أزرار كبسولية (Compact Pills)"} /></option>
            </select>
          </label>

          <label className="admin__field">
            <span className="admin__label"><AdminText ar={"شكل بطاقات الأصناف"} en={"Card Style"} both={"شكل بطاقات الأصناف · Card Style"} /></span>
            <select name="cardStyle" className="admin__select" defaultValue={working.storefrontConfig.cardStyle}>
              <option value="elevated"><AdminText ar={"مرتفعة بظل ناعم"} en={"Elevated"} both={"مرتفعة بظل ناعم · Elevated"} /></option>
              <option value="bordered"><AdminText ar={"إطار واضح"} en={"Bordered"} both={"إطار واضح · Bordered"} /></option>
              <option value="glass"><AdminText ar={"زجاجي شفاف"} en={"Glass"} both={"زجاجي شفاف · Glass"} /></option>
              <option value="minimal"><AdminText ar={"بسيط"} en={"Minimal"} both={"بسيط · Minimal"} /></option>
            </select>
          </label>

          <label className="admin__field">
            <span className="admin__label"><AdminText ar={"شكل الأزرار"} en={"Button Geometry"} both={"شكل الأزرار · Button Geometry"} /></span>
            <select name="buttonStyle" className="admin__select" defaultValue={working.storefrontConfig.buttonStyle}>
              <option value="pill"><AdminText ar={"دائري كبسولي"} en={"Pill"} both={"دائري كبسولي · Pill"} /></option>
              <option value="rounded"><AdminText ar={"حواف ناعمة"} en={"Rounded"} both={"حواف ناعمة · Rounded"} /></option>
              <option value="sharp"><AdminText ar={"حواف مستقيمة"} en={"Sharp"} both={"حواف مستقيمة · Sharp"} /></option>
            </select>
          </label>

          <label className="admin__field">
            <span className="admin__label"><AdminText ar={"تخطيط عرض المنتجات"} en={"Default View"} both={"تخطيط عرض المنتجات · Default View"} /></span>
            <select name="variantKey" className="admin__select" defaultValue={working.variantKey}>
              <option value="a"><AdminLabel value={"شبكة بطاقات (Grid View)"} /></option>
              <option value="b"><AdminLabel value={"قائمة سريعة (List View)"} /></option>
              <option value="c"><AdminLabel value={"صور كبيرة (Large Photo View)"} /></option>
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
            {savingDraft ? <AdminLabel value={"جارٍ حفظ المسودة…"} /> : <AdminLabel value={"حفظ كمسودة للمعاينة · Save Draft"} />}
          </button>
          <a
            href={`/m/${publicId}`}
            target="_blank"
            rel="noreferrer"
            className="admin__button admin__button--secondary"
          ><AdminLabel value={"فتح المنيو الحي (/m/"} />{publicId})
          </a>
        </div>
      </form>

      {/* 3. Multi-Device Live Preview (Mobile / Tablet / Desktop, AR/EN, Light/Dark, Draft/Live) */}
      <div className="noriva-studio__preview" style={{ marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>
            3 · المعاينة التفاعلية المباشرة · Live Multi-Device Preview
          </h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
            <AdminAttributes><select aria-label="فرع المعاينة" className="admin__select" value={previewBranch} onChange={e => setPreviewBranch(e.target.value)}>
              <option value=""><AdminLabel value={"المنيو الرئيسي"} /></option>
              {previewBranches.map(branch => <option key={branch.key} value={branch.key}>{branch.name}</option>)}
            </select></AdminAttributes>
            <AdminAttributes><select aria-label="محاكاة عرض" className="admin__select" value={previewCampaign} onChange={e => setPreviewCampaign(e.target.value)}>
              <option value=""><AdminLabel value={"معاينة العرض حسب حالته"} /></option>
              {promotionOffers.map(offer => <option key={offer.key} value={offer.key}><AdminLabel value={"محاكاة: "} />{offer.titleAr}</option>)}
            </select></AdminAttributes>
            {(['mobile', 'tablet', 'desktop'] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`admin__button ${device === d ? '' : 'admin__button--secondary'}`}
                style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
                onClick={() => setDevice(d)}
              >
                {d === 'mobile' ? <AdminLabel value={"جوال · Mobile"} /> : d === 'tablet' ? <AdminLabel value={"تابلت · Tablet"} /> : <AdminLabel value={"كمبيوتر · Desktop"} />}
              </button>
            ))}
            <button
              type="button"
              className="admin__button admin__button--secondary"
              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
              onClick={() => setPreviewLang((l) => (l === 'ar' ? 'en' : 'ar'))}
            >
              {previewLang === 'ar' ? <AdminLabel value={"اللغة: العربية (RTL)"} /> : <AdminLabel value={"Lang: English (LTR)"} />}
            </button>
            <button
              type="button"
              className="admin__button admin__button--secondary"
              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
              onClick={() =>
                setPreviewTone((t) => (t === 'auto' ? 'light' : t === 'light' ? 'dark' : 'auto'))
              }
            >
              {previewTone === 'auto' ? <AdminLabel value={"الوضع: تلقائي"} /> : previewTone === 'light' ? <AdminLabel value={"الوضع: فاتح"} /> : <AdminLabel value={"الوضع: داكن"} />}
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
              {previewSource === 'draft' ? <AdminLabel value={"المصدر: المسودة · Draft"} /> : <AdminLabel value={"المصدر: المنشور · Live"} />}
            </button>
          </div>
        </div>

        <div className="noriva-studio__frame">
          {previewCampaign && <p className="admin__hint"><AdminLabel value={"محاكاة خاصة للعرض المحدد، حتى لو لم يكن فعّالاً. لا تؤثر على المنيو العام."} /></p>}
          <a href={previewSrc} target="_blank" rel="noopener noreferrer" className="admin__button admin__button--secondary"><AdminLabel value={"فتح المعاينة في تبويب مستقل"} /></a>
          <AdminAttributes key={previewSrc}><iframe
            key={previewSrc}
            src={previewSrc+'&sidePreview=1'}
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
          /></AdminAttributes>
        </div>
      </div>

      </div>
      {/* 4. Version History & One-Click Rollback */}
      <div>
        <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '0.5rem' }}>
          4 · سجل الإصدارات والاستعادة الفورية · Version History &amp; Rollback
        </h3>
        {versions.length === 0 ? (
          <p className="admin__hint"><AdminLabel value={"لم يتم تسجيل إصدارات منشورة بعد. عند أول نشر سيُحفظ الإصدار الأصلي تلقائياً كـ v1 لضمان إمكانية الاستعادة الفورية."} /></p>
        ) : (
          <div className="admin__table-scroll">
            <table className="admin__table">
              <thead>
                <tr>
                  <th><AdminLabel value={"الإصدار"} /></th>
                  <th><AdminLabel value={"القالب"} /></th>
                  <th><AdminLabel value={"الوصف"} /></th>
                  <th><AdminLabel value={"التاريخ"} /></th>
                  <th><AdminLabel value={"استعادة"} /></th>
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
                        ><AdminText ar={"استعادة"} en={"Restore"} both={"استعادة · Restore"} /></button>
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

const SECTION_NAMES: Record<string, string> = {
  hero: 'البانر الرئيسي', menu: 'أقسام المنيو', offers: 'العروض', reviews: 'التقييمات', location: 'الموقع والتواصل',
};

function PageSectionOrder({ initial }: { initial: string[] }) {
  const [order, setOrder] = useState(initial);
  const move = (from: number, to: number) => {
    if (from < 0 || to < 0 || from >= order.length || to >= order.length || from === to) return;
    setOrder(current => {
      const next = [...current]; const [item] = next.splice(from, 1); if (item === undefined) return current; next.splice(to, 0, item); return next;
    });
  };
  return <fieldset className="noriva-studio__promotions" dir="rtl">
    <legend><AdminLabel value={"عناصر الصفحة"} /></legend>
    <p className="admin__hint"><AdminLabel value={"اسحب العناصر أو استخدم الأسهم لتغيير ترتيبها ثم احفظ المسودة. إذا كانت العروض مضمنة في المنيو، يتبع مكانها إعداد البانرات."} /></p>
    <ol className="noriva-section-order">
      {order.map((key,index) => <li key={key} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',key)}
        onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();move(order.indexOf(e.dataTransfer.getData('text/plain')),index);}}>
        <input type="hidden" name="pageSectionOrder" value={key} />
        <span aria-hidden="true">⠿</span><strong>{SECTION_NAMES[key]}</strong>
        <button type="button" disabled={index===0} onClick={()=>move(index,index-1)} aria-label={'رفع ' + SECTION_NAMES[key]}>↑</button>
        <button type="button" disabled={index===order.length-1} onClick={()=>move(index,index+1)} aria-label={'خفض ' + SECTION_NAMES[key]}>↓</button>
      </li>)}
    </ol>
  </fieldset>;
}
