'use client';

import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { useState } from 'react';

import { ActionButton, ActionForm, CheckboxField, SelectField, TextArea, TextField } from '../../../components';
import type { ActionState } from '@/server/admin/actions';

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
  businessId,
  publicId,
  currency,
  offers, media,
  upsertOffer,
  deleteOffer,
}: {
  businessId: string;
  publicId: string;
  currency: string;
  offers: OfferRow[];
  media: { id: string; label: string; url: string }[];
  upsertOffer: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  deleteOffer: (businessId: string, offerId: string, publicId: string) => Promise<ActionState>;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const current = offers.find(offer => offer.id === editing);
  const [imageChoice, setImageChoice] = useState('keep');
  const selectedImage = media.find(image => image.id === (imageChoice === 'keep' ? current?.imageMediaId : imageChoice));
  return (
    <>
      <section className="admin__panel">
        <header className="admin__panel-head"><h2 className="admin__panel-title"><AdminText ar={"العروض الحالية"} en={"Current offers"} both={"العروض الحالية · Current offers"} /></h2>
          <button type="button" className="admin__button" onClick={() => { setEditing(null); setImageChoice('keep'); document.getElementById('offer-editor')?.scrollIntoView(); }}><AdminLabel value={"إضافة عرض"} /></button>
        </header>
        {offers.length === 0 ? (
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
                  <th scope="col"><AdminLabel value={"Actions"} /></th>
                </tr>
              </thead>
              <tbody>
                {offers.map((offer) => (
                  <tr key={offer.id} data-offer-admin={offer.key}>
                    <td>
                      <code>{offer.key}</code>
                    </td>
                    <td>{offer.titleEn ?? offer.titleAr}</td>
                    <td>{STATE_LABEL[offer.state] ?? offer.state}</td>
                    <td>{offer.placement}</td>
                    <td>
                      {offer.startsAt?.slice(0, 16).replace('T', ' ') ?? '—'} →{' '}
                      {offer.endsAt?.slice(0, 16).replace('T', ' ') ?? '—'}
                    </td>
                    <td className="admin__numeric">{offer.offerPrice ?? '—'}</td>
                    <td>
                      <button type="button" className="admin__button admin__button--secondary admin__button--small" onClick={() => { setEditing(offer.id); setImageChoice('keep'); document.getElementById('offer-editor')?.scrollIntoView(); }}><AdminLabel value={"تعديل"} /></button>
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
        <h2 className="admin__panel-title">{current ? "تعديل " + current.titleAr : <AdminLabel value={"إنشاء عرض جديد"} />}<AdminLabel value={" · Create or update an offer"} /></h2>
        <p className="admin__hint"><AdminLabel value={"Reusing a key updates that offer. Times are read in the timezone below, not the server’s. لإعداد عرض جديد قبل تفعيله، احفظه دون تحديد Enabled ثم افتح معاينة العرض. تعديل عرض مفعّل يحفظ محتواه مباشرة، ولا تنشره قبل مراجعة التعديلات."} /></p>
        <ActionForm key={current?.id ?? "new"} action={upsertOffer} submitLabel="Save offer · حفظ العرض" keepValues>
          <div className="admin__grid">
            {current ? <label className="admin__field"><AdminLabel value={"المعرف "} /><input type="hidden" name="key" value={current.key} /><code>{current.key}</code></label> : <TextField name="key" label="Key" hint="e.g. ramadan-set" required />}
            <TextField name="titleAr" label="Title (Arabic)" dir="rtl" defaultValue={current?.titleAr ?? ""} required />
            <TextField name="titleEn" label="Title (English)" defaultValue={current?.titleEn ?? ""} />
            <SelectField
              name="placement"
              label="Placement"
              defaultValue={current?.placement ?? "FEATURED"}
              options={[
                { value: 'HERO', label: 'Hero' },
                { value: 'FEATURED', label: 'Featured' },
                { value: 'BANNER', label: 'Banner' },
                { value: 'SECTION', label: 'Offers section' },
              ]}
            />
          </div>

          <div className="admin__grid">
            <TextArea name="descriptionAr" label="Description (Arabic)" dir="rtl" defaultValue={current?.descriptionAr ?? ""} />
            <TextArea name="descriptionEn" label="Description (English)" defaultValue={current?.descriptionEn ?? ""} />
          </div>

          <div className="noriva-studio__promotions" dir="rtl">
            <label className="admin__field"><AdminLabel value={"صورة العرض من مكتبة المطعم"} /><select className="admin__select" name="imageMediaId" value={imageChoice} onChange={e=>setImageChoice(e.target.value)}>
                <option value="keep"><AdminLabel value={"الإبقاء على الصورة الحالية"} /></option><option value="remove"><AdminLabel value={"بدون صورة"} /></option>
                {media.map(image=><option key={image.id} value={image.id}>{image.label}</option>)}
              </select>
            </label>
            {selectedImage && <img src={selectedImage.url} alt={selectedImage.label} style={{ maxWidth: '24rem', width: '100%', maxHeight: '13rem', objectFit: 'contain' }} />}
            <a href={'/admin/businesses/' + businessId + '/media'}><AdminLabel value={"إدارة صور المطعم الأصلية"} /></a>
          </div>
          <div className="admin__grid">
            <TextField name="originalPrice" defaultValue={current?.originalPrice ?? ""} label={`Original price (${currency})`} />
            <TextField name="offerPrice" defaultValue={current?.offerPrice ?? ""} label={`Offer price (${currency})`} />
            <TextField name="discountPercent" type="number" defaultValue={current?.discountPercent == null ? "" : String(current.discountPercent)} label="نسبة الخصم الاختيارية (%)" />
            <TextField name="ctaLabelAr" defaultValue={current?.ctaLabelAr ?? ""} label="CTA label (Arabic)" dir="rtl" />
            <TextField name="ctaLabelEn" defaultValue={current?.ctaLabelEn ?? ""} label="CTA label (English)" />
            <TextField name="ctaUrl" defaultValue={current?.ctaUrl ?? ""} label="CTA link" />
          </div>

          <div className="admin__grid">
            <TextField name="startsAt" label="Starts" type="datetime-local" defaultValue={current?.startsLocal ?? ""} />
            <TextField name="endsAt" label="Ends" type="datetime-local" defaultValue={current?.endsLocal ?? ""} />
            <TextField name="timezone" label="Timezone" defaultValue={current?.timezone ?? "Asia/Riyadh"} />
            <TextField name="sortOrder" label="Sort order" defaultValue={String(current?.sortOrder ?? 0)} />
          </div>

          <div className="admin__grid">
            <CheckboxField name="isActive" label="Enabled · تفعيل العرض للعملاء" defaultChecked={current?.isActive ?? false} />
            <CheckboxField name="isFeatured" label="Feature this offer" defaultChecked={current?.isFeatured ?? false} />
          </div>
        </ActionForm>
      </section>
    </>
  );
}
