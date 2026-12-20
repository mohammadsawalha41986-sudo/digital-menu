'use client';

import { AdminLabel, useAdminLocale } from '@/app/admin/locale';


import { useEffect, useState } from 'react';

import { ActionButton, ActionForm, CheckboxField, SelectField, TextArea, TextField } from '../../../components';
import type { ActionState } from '@/server/admin/actions';
import { DAILY_OFFER_MODES, type DailyOfferLayout } from '@/templates/street-food/sabah/daily-offer-layout';

interface OfferRow {
  id: string;
  key: string;
  titleAr: string;
  titleEn: string | null;
  state: string;
  placement: string;
  startsAt: string | null;
  endsAt: string | null;
  offerPrice: string | null; originalPrice: string | null;
  descriptionAr: string | null; descriptionEn: string | null;
  ctaLabelAr: string | null; ctaLabelEn: string | null; ctaUrl: string | null;
  isActive: boolean; isFeatured: boolean; sortOrder: number; timezone: string;
  startsLocal: string; endsLocal: string; imageMediaId: string | null; discountPercent: number | null;
}

const STATE_LABEL: Record<string, string> = {
  live: 'Live now',
  scheduled: 'Scheduled',
  expired: 'Expired — not shown',
  disabled: 'Disabled',
};

export function OfferManager({
  initialKey,
  businessId,
  publicId,
  currency,
  offers, media, dishes,
  layout, saveLayout,
  upsertOffer,
  deleteOffer,
}: {
  initialKey: string;
  businessId: string;
  publicId: string;
  currency: string;
  offers: OfferRow[];
  layout: DailyOfferLayout;
  saveLayout: (previous:ActionState, formData:FormData)=>Promise<ActionState>;
  dishes: { id: string; nameAr: string; nameEn: string | null; descriptionAr: string | null; descriptionEn: string | null; price: string | null; imageMediaId: string | null; categoryAr: string; categoryEn: string | null }[];
  media: { id: string; label: string; url: string }[];
  upsertOffer: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  deleteOffer: (businessId: string, offerId: string, publicId: string) => Promise<ActionState>;
}) {
  const { locale } = useAdminLocale();
  const tr = (ar: string, en: string) => locale === 'ar' ? ar : locale === 'en' ? en : ar + ' · ' + en;
  const [tab, setTab] = useState<'daily' | 'campaigns'>('daily');
  const [dishId, setDishId] = useState('');
  const [query, setQuery] = useState('');
  const [newKey, setNewKey] = useState(initialKey);
  const [fileName, setFileName] = useState('');
  const [localImage, setLocalImage] = useState<string | null>(null);
  useEffect(() => () => { if (localImage) URL.revokeObjectURL(localImage); }, [localImage]);
  const dish = dishes.find(item => item.id === dishId);
  const [editing, setEditing] = useState<string | null>(null);
  const current = offers.find(offer => offer.id === editing);
  const [imageChoice, setImageChoice] = useState('keep');
  const selectedImage = media.find(image => image.id === (imageChoice === 'keep' ? current?.imageMediaId : imageChoice));
  const daily = offers.filter(offer => offer.placement === 'FEATURED');
  const campaigns = offers.filter(offer => offer.placement !== 'FEATURED');
  const visible = tab === 'daily' ? daily : campaigns;
  const startNew = (next: 'daily' | 'campaigns') => {
    setTab(next); setEditing(null); setDishId(''); setImageChoice('keep'); setFileName(''); setLocalImage(null);
    setNewKey((next === 'daily' ? 'daily-' : 'campaign-') + crypto.randomUUID().slice(0, 12));
  };
  return (
    <>
      <div className="admin__panel" style={{display:'flex', flexWrap:'wrap', alignItems:'center', gap:12}}>
        <button type="button" className={'admin__button' + (tab === 'daily' ? '' : ' admin__button--secondary')} aria-pressed={tab === 'daily'} onClick={() => startNew('daily')}>{tr('عروض اليوم', 'Daily offers')} ({daily.length})</button>
        <button type="button" className={'admin__button' + (tab === 'campaigns' ? '' : ' admin__button--secondary')} aria-pressed={tab === 'campaigns'} onClick={() => startNew('campaigns')}>{tr('البانرات والحملات', 'Banners & campaigns')} ({campaigns.length})</button>
        <p className="admin__hint">{tr('عروض اليوم وجبات مستقلة بسعر خاص وصورة موحدة. البانرات تبقى في مواضعها الإعلانية.', 'Daily offers are independent meal cards. Banners remain in their advertising placements.')}</p>
      </div>
      {tab === 'daily' && <section className="admin__panel">
        <h2 className="admin__panel-title">{tr('تصميم عرض عروض اليوم','Daily offer display')}</h2>
        <ActionForm action={saveLayout} submitLabel={tr('حفظ ونشر شكل عروض اليوم','Publish daily offer layout')} keepValues>
          <div className="admin__grid">
            {(['mobile','tablet','desktop'] as const).map(device => <label key={device} className="admin__field">{({mobile:tr('الجوال','Mobile'),tablet:tr('اللوحي','Tablet'),desktop:tr('الكمبيوتر','Desktop')})[device]}
              <select className="admin__select" name={device} defaultValue={layout[device]}>
                {DAILY_OFFER_MODES.map(mode=><option key={mode} value={mode}>{({grid:tr('شبكة','Grid'),carousel:tr('سلايدر أفقي','Carousel'),list:tr('قائمة أفقية','List'),large:tr('بطاقات كبيرة','Large cards')})[mode]}</option>)}
              </select>
            </label>)}
            {(['mobile','tablet','desktop'] as const).map(device => <label className="admin__field" key={device+'Columns'}>{({mobile:tr('أعمدة الجوال','Mobile columns'),tablet:tr('أعمدة اللوحي','Tablet columns'),desktop:tr('أعمدة الكمبيوتر','Desktop columns')})[device]}
              <input className="admin__input" type="number" min={1} max={device==='mobile'?3:device==='tablet'?4:6} name={device+'Columns'} defaultValue={layout[`${device}Columns`]} required />
            </label>)}
            <SelectField name="shape" label={tr('شكل الصورة','Photo shape')} defaultValue={layout.shape} options={[{value:'square',label:tr('مربع','Square')},{value:'landscape',label:tr('عرضي','Landscape')},{value:'portrait',label:tr('طولي','Portrait')}]} />
            <SelectField name="fit" label={tr('ملاءمة الصورة','Photo fit')} defaultValue={layout.fit} options={[{value:'contain',label:tr('إظهار الصورة كاملة','Full image')},{value:'cover',label:tr('ملء البطاقة','Fill card')}]} />
            <SelectField name="order" label={tr('ترتيب العروض','Offer ordering')} defaultValue={layout.order} options={[{value:'manual',label:tr('يدوي حسب رقم الترتيب','Manual by sort number')},{value:'price-up',label:tr('السعر من الأقل','Lowest price')},{value:'price-down',label:tr('السعر من الأعلى','Highest price')},{value:'discount',label:tr('أكبر نسبة خصم','Biggest saving')}]} />
            <CheckboxField name="visible" label={tr('إظهار عروض اليوم','Show daily offers')} defaultChecked={layout.visible} />
          </div>
          <a className="admin__button admin__button--secondary" href={`/admin/preview/${businessId}`} target="_blank" rel="noopener noreferrer">{tr('معاينة المنشور','Preview published menu')}</a>
        </ActionForm>
      </section>}
      <section className="admin__panel">
        <header className="admin__panel-head"><h2 className="admin__panel-title">{tab === 'daily' ? tr('إدارة عروض اليوم', 'Manage daily offers') : tr('إدارة البانرات والحملات', 'Manage banners & campaigns')}</h2>
          <button type="button" className="admin__button" onClick={() => { startNew(tab); document.getElementById('offer-editor')?.scrollIntoView(); }}><AdminLabel value={"إضافة عرض"} /></button>
        </header>
        {visible.length === 0 ? (
          <p className="admin__empty"><AdminLabel value={"No offers yet."} /></p>
        ) : (
          <div className="admin__table-scroll">
            <table className="admin__table">
              <thead>
                <tr>
                  <th scope="col"><AdminLabel value={"Key"} /></th>
                  <th scope="col"><AdminLabel value={"Title"} /></th>
                  <th scope="col"><AdminLabel value={"State"} /></th>
                  <th scope="col"><AdminLabel value={"Placement"} /></th>
                  <th scope="col"><AdminLabel value={"Window"} /></th>
                  <th scope="col" className="admin__numeric"><AdminLabel value={"Price ("} />{currency})</th>
                  <th scope="col">{tr("الترتيب","Order")}</th><th scope="col"><AdminLabel value={"Actions"} /></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((offer) => (
                  <tr key={offer.id} data-offer-admin={offer.key} data-offer-order={offer.sortOrder} data-featured={offer.isFeatured}>
                    <td>
                      <code>{offer.key}</code>
                    </td>
                    <td>{media.find(m => m.id === offer.imageMediaId) && <img src={media.find(m => m.id === offer.imageMediaId)!.url} alt="" style={{width:60,height:60,objectFit:"contain",borderRadius:8,verticalAlign:"middle",marginInlineEnd:8}} />}{locale === "en" ? offer.titleEn ?? offer.titleAr : offer.titleAr}</td>
                    <td>{({live:tr("مفعّل","Live"),scheduled:tr("مجدول","Scheduled"),expired:tr("منتهي","Expired"),disabled:tr("غير مفعّل","Disabled")} as Record<string,string>)[offer.state] ?? STATE_LABEL[offer.state]}</td>
                    <td>{offer.placement === "FEATURED" ? tr("عرض يومي","Daily offer") : offer.placement === "BANNER" ? tr("بانر","Banner") : offer.placement}</td>
                    <td>
                      {offer.startsLocal || '—'} →{' '}
                      {offer.endsLocal || '—'}
                    </td>
                    <td className="admin__numeric">{offer.originalPrice && <s style={{marginInlineEnd:8}}>{offer.originalPrice}</s>}{offer.offerPrice ?? '—'}</td>
                    <td>{offer.sortOrder}</td><td>
                      <button type="button" className="admin__button admin__button--secondary admin__button--small" onClick={() => { setEditing(offer.id); setDishId(''); setImageChoice('keep'); setFileName(''); setLocalImage(null); document.getElementById('offer-editor')?.scrollIntoView(); }}><AdminLabel value={"تعديل"} /></button>
                      <a className="admin__button admin__button--secondary admin__button--small" href={`/admin/preview/${businessId}?draft=1&campaign=${encodeURIComponent(offer.key)}`} target="_blank" rel="noopener noreferrer"><AdminLabel value={"معاينة العرض"} /></a>
                      <ActionButton
                        action={deleteOffer.bind(null, businessId, offer.id, publicId)}
                        label="Remove"
                        variant="danger"
                        confirm={`Remove offer ${offer.key}?`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin__panel" id="offer-editor">
        <h2 className="admin__panel-title">{current ? tr("تعديل", "Edit") + " " + current.titleAr : tab === "daily" ? tr("إنشاء عرض يومي","Create daily offer") : tr("إنشاء حملة","Create campaign")}</h2>
        <p className="admin__hint"><AdminLabel value={"Reusing a key updates that offer. Times are read in the timezone below, not the server’s. لإعداد عرض جديد قبل تفعيله، احفظه دون تحديد Enabled ثم افتح معاينة العرض. تعديل عرض مفعّل يحفظ محتواه مباشرة، ولا تنشره قبل مراجعة التعديلات."} /></p>
        {!current && tab === 'daily' && <div className="admin__grid" style={{marginBlock:12}}>
          <label className="admin__field">{tr('البحث عن صنف من المنيو','Find a menu item')}<input className="admin__input" value={query} onChange={e => setQuery(e.target.value)} placeholder={tr('اسم الصنف أو القسم','Item or category name')} /></label>
          <label className="admin__field">{tr('اختر صنفاً أو أنشئ وجبة خاصة','Select an item or create a custom meal')}<select className="admin__select" value={dishId} onChange={e => { const selected = dishes.find(x=>x.id===e.target.value); if (!newKey) setNewKey('daily-' + crypto.randomUUID().slice(0,12)); setDishId(e.target.value); setImageChoice(selected?.imageMediaId ?? 'keep'); setFileName(''); setLocalImage(null); }}>
            <option value="">{tr('وجبة خاصة (إدخال يدوي)','Custom meal (manual entry)')}</option>
            {dishes.filter(x => x.id === dishId || [x.nameAr,x.nameEn,x.categoryAr,x.categoryEn].some(v=>v?.toLowerCase().includes(query.toLowerCase()))).map(x => <option key={x.id} value={x.id}>{locale==='en' ? x.categoryEn ?? x.categoryAr : x.categoryAr} — {locale==='en' ? x.nameEn ?? x.nameAr : x.nameAr} {x.price ?? ''}</option>)}
          </select></label>
        </div>}
        <ActionForm key={current?.id ?? tab + '-' + newKey + '-' + dishId} action={upsertOffer} submitLabel="Save offer · حفظ العرض" keepValues>
          <div className="admin__grid">
            {current ? <label className="admin__field"><AdminLabel value={"المعرف "} /><input type="hidden" name="key" value={current.key} /><code>{current.key}</code></label> : <TextField name="key" label="Key" hint={tr("معرّف داخلي فريد (يمكن تركه فارغاً)","Unique internal identifier (optional)")} defaultValue={newKey} />}
            <TextField name="titleAr" label="Title (Arabic)" dir="rtl" defaultValue={current?.titleAr ?? dish?.nameAr ?? ""} required />
            <TextField name="titleEn" label="Title (English)" defaultValue={current?.titleEn ?? dish?.nameEn ?? ""} />
            <SelectField
              name="placement"
              label="Placement"
              defaultValue={current?.placement ?? (tab === "daily" ? "FEATURED" : "BANNER")}
              options={[
                { value: 'HERO', label: 'Hero' },
                { value: 'FEATURED', label: tr('عرض يومي', 'Daily offer') },
                { value: 'BANNER', label: 'Banner' },
                { value: 'SECTION', label: 'Offers section' },
              ]}
            />
          </div>

          <div className="admin__grid">
            <TextArea name="descriptionAr" label="Description (Arabic)" dir="rtl" defaultValue={current?.descriptionAr ?? dish?.descriptionAr ?? ""} />
            <TextArea name="descriptionEn" label="Description (English)" defaultValue={current?.descriptionEn ?? dish?.descriptionEn ?? ""} />
          </div>

          <div className="noriva-studio__promotions" dir="rtl">
            <label className="admin__field"><AdminLabel value={"صورة العرض من مكتبة المطعم"} /><select className="admin__select" name="imageMediaId" value={imageChoice} onChange={e=>setImageChoice(e.target.value)}>
                <option value="keep" data-image={media.find(m => m.id === current?.imageMediaId)?.url}><AdminLabel value={"الإبقاء على الصورة الحالية"} /></option><option value="remove"><AdminLabel value={"بدون صورة"} /></option>
                {media.map(image=><option key={image.id} data-image={image.url} value={image.id}>{image.label}</option>)}
              </select>
            </label>
            <label className="admin__field">{tr('رفع صورة من جهازك','Upload an image from your device')}<input type="file" name="offerImage" accept="image/jpeg,image/png,image/webp" className="admin__input" onChange={e => { const file = e.target.files?.[0]; setFileName(file?.name ?? ''); setLocalImage(file ? URL.createObjectURL(file) : null); }} /></label>
            {fileName && <p className="admin__hint">{tr('سيتم اعتماد الصورة الجديدة عند الحفظ:','New image will be used when saved:')} {fileName}</p>}
            {localImage && <img src={localImage} alt={tr("معاينة الصورة الجديدة","New image preview")} style={{maxWidth:"24rem",width:"100%",maxHeight:"16rem",objectFit:"contain"}} />}
            {selectedImage && !fileName && <img src={selectedImage.url} alt={selectedImage.label} style={{ maxWidth: '24rem', width: '100%', maxHeight: '13rem', objectFit: 'contain' }} />}
            <a href={'/admin/businesses/' + businessId + '/media'}><AdminLabel value={"إدارة صور المطعم الأصلية"} /></a>
          </div>
          <div className="admin__grid">
            <TextField name="originalPrice" defaultValue={current?.originalPrice ?? dish?.price ?? ""} label={tr(`السعر قبل العرض (${currency})`, `Original price (${currency})`)} />
            <TextField name="offerPrice" defaultValue={current?.offerPrice ?? ""} label={tr(`السعر بعد العرض (${currency})`, `Offer price (${currency})`)} />
            <TextField name="discountPercent" type="number" defaultValue={current?.discountPercent == null ? "" : String(current.discountPercent)} label="نسبة الخصم الاختيارية (%)" />
            <TextField name="ctaLabelAr" defaultValue={current?.ctaLabelAr ?? ""} label="CTA label (Arabic)" dir="rtl" />
            <TextField name="ctaLabelEn" defaultValue={current?.ctaLabelEn ?? ""} label="CTA label (English)" />
            <TextField name="ctaUrl" defaultValue={current?.ctaUrl ?? ""} label="CTA link" />
          </div>

          <div className="admin__grid">
            <TextField name="startsAt" label="Starts" type="datetime-local" defaultValue={current?.startsLocal ?? ""} />
            <TextField name="endsAt" label="Ends" type="datetime-local" defaultValue={current?.endsLocal ?? ""} />
            <TextField name="timezone" label="Timezone" defaultValue={current?.timezone ?? "Asia/Riyadh"} />
            <TextField name="sortOrder" label={tr("الترتيب اليدوي (الأقل يظهر أولاً)","Manual order (lowest first)")} defaultValue={String(current?.sortOrder ?? 0)} />
          </div>

          <p className="admin__hint">{tr("هذه الأسعار للحملة فقط، ولا تعدّل سعر الصنف الأصلي. للخصم داخل السلة استخدم خصومات الأصناف.","These campaign prices do not change the menu item price. Use dish discounts for checkout discounts.")}</p>
          <div className="admin__grid">
            <CheckboxField name="isActive" label="Enabled · تفعيل العرض للعملاء" defaultChecked={current?.isActive ?? false} />
            <CheckboxField name="isFeatured" label="Feature this offer" defaultChecked={current?.isFeatured ?? false} />
          </div>
        </ActionForm>
      </section>
    </>
  );
}
