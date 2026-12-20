'use client';

import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { useState } from 'react';
import { UploadImages } from './upload-images';
import { ActionButton, ActionForm, SelectField, TextField } from '../../../components';
import type { ActionState } from '@/server/admin/actions';
import { matchesMediaReview, MEDIA_REVIEW_FILTERS, type MediaReviewFilter } from '@/lib/media-review';
import { FocalEditor } from './focal-editor';

interface MediaRow {
  id: string;
  categories: string[];
  items: string[];
  kind: string;
  url: string;
  /** Set when the image is hosted elsewhere and only linked to. */
  sourceUrl: string | null;
  altAr: string | null;
  altEn: string | null;
  originalName: string | null;
  sizeKb: number;
  width: number | null;
  height: number | null;
  focalX: number | null;
  focalY: number | null;
  derivativeWidths: number[];
  quality: { level: 'GOOD' | 'FAIR' | 'POOR'; notes: string[] } | null;
}

export function MediaLibrary({
  businessId,
  publicId,
  media,
  itemCodes,
  categoryKeys,
  uploadMedia,
  assignMedia,
  deleteMedia,
  setFocalPoint,
  setAltText,
  optimiseAll,
}: {
  businessId: string;
  publicId: string;
  media: MediaRow[];
  itemCodes: string[];
  categoryKeys: string[];
  uploadMedia: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  assignMedia: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  deleteMedia: (businessId: string, mediaId: string, publicId: string) => Promise<ActionState>;
  setFocalPoint: (
    businessId: string,
    publicId: string,
    mediaId: string,
    previous: ActionState,
    formData: FormData,
  ) => Promise<ActionState>;
  setAltText: (
    businessId: string,
    publicId: string,
    mediaId: string,
    previous: ActionState,
    formData: FormData,
  ) => Promise<ActionState>;
  optimiseAll: (businessId: string, publicId: string) => Promise<ActionState>;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [review, setReview] = useState<MediaReviewFilter>('all');
  const linkedCategories = [...new Set(media.flatMap((entry) => entry.categories))].sort();
  const filtered = media.filter((entry) => matchesMediaReview(entry, review) && (!category || entry.categories.includes(category)) &&
    [entry.originalName, entry.altAr, entry.altEn, entry.sourceUrl, ...entry.items].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminLabel value={"Upload an image"} /></h2>
        <p className="admin__hint"><AdminLabel value={"JPEG, PNG or WebP, up to 8MB. Identical files are reused rather than stored twice."} /></p>
        <UploadImages upload={uploadMedia} />
      </section>

      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminLabel value={"Assign an image"} /></h2>
        <ActionForm action={assignMedia} submitLabel="Assign">
          <div className="admin__grid">
            <SelectField
              name="mediaId"
              label="Image"
              options={[
                { value: '', label: '— none (clear the assignment) —' },
                ...media.map((entry) => ({
                  value: entry.id, imageUrl:entry.url,
                  label: entry.originalName ?? entry.id,
                })),
              ]}
            />
            <SelectField
              name="targetType"
              label="Assign to"
              defaultValue="item"
              options={[
                { value: 'item', label: 'Menu item' },
                { value: 'category', label: 'Category' },
                { value: 'offer', label: 'Offer' },
                { value: 'business-logo', label: 'Business logo' },
                { value: 'business-og', label: 'Share image' },
              ]}
            />
            <TextField
              name="targetKey"
              label="Item code / category key / offer key"
              hint={
                itemCodes.length > 0
                  ? `Items: ${itemCodes.slice(0, 6).join(', ')}${itemCodes.length > 6 ? '…' : ''}`
                  : 'Not needed for logo or share image.'
              }
            />
          </div>
          {categoryKeys.length > 0 ? (
            <p className="admin__hint"><AdminLabel value={"Categories: "} />{categoryKeys.join(', ')}</p>
          ) : null}
        </ActionForm>
      </section>

      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"مراجعة الوسائط"} en={"Library"} both={"Library · مراجعة الوسائط"} /></h2>
        <AdminAttributes><div className="admin__actions" role="group" aria-label="Media review">
          {MEDIA_REVIEW_FILTERS.map(({ key, label }) => (
            <button key={key} type="button" className="admin__button admin__button--secondary"
              aria-pressed={review === key} onClick={() => setReview(key)}>
              {label} ({media.filter((entry) => matchesMediaReview(entry, key)).length})
            </button>
          ))}
        </div></AdminAttributes>
        <p className="admin__hint"><AdminLabel value={"Review flags are not proof of a wrong dish photo. Confirm the image before assigning or replacing it."} /></p>
        <div className="admin__actions">
          <ActionButton
            action={optimiseAll.bind(null, businessId, publicId)}
            label="Generate smaller versions"
            pendingLabel="Optimising…"
          />
          <span className="admin__hint"><AdminLabel value={"Images uploaded from now on are optimised automatically. This catches up on anything uploaded earlier — twenty at a time."} /></span>
        </div>

        <div className="admin__grid">
          <label className="admin__field"><AdminLabel value={"اسم الصورة · Image name"} /><input type="search" className="admin__input" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          <label className="admin__field"><AdminLabel value={"القسم · Category"} /><select className="admin__select" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value=""><AdminText ar={"كل الأقسام"} en={"All categories"} both={"كل الأقسام · All categories"} /></option>
              {linkedCategories.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div>
        {filtered.length === 0 ? (
          <p className="admin__empty"><AdminLabel value={"No images match the current filters."} /></p>
        ) : (
          <div className="admin__qr-grid">
            {filtered.map((entry) => (
              <figure className="admin__qr-preview" key={entry.id} data-media={entry.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={entry.url} alt={entry.altEn ?? entry.altAr ?? ''} loading="lazy" />
                <figcaption className="admin__hint">
                  {entry.sourceUrl ? <AdminLabel value={"Linked"} /> : (entry.originalName ?? entry.id)} · {entry.kind}
                  {entry.sourceUrl ? '' : ` · ${entry.sizeKb} KB`}
                  {entry.width && entry.height ? ` · ${entry.width}×${entry.height}` : ''}
                  {entry.sourceUrl
                    ? <AdminLabel value={" · served from its own origin"} />
                    : entry.derivativeWidths.length > 0
                      ? ` · ${entry.derivativeWidths.length} smaller versions`
                      : <AdminLabel value={" · not optimised"} />}
                  {entry.altAr || entry.altEn ? '' : <AdminLabel value={" · no alt text"} />}
                </figcaption>

                {entry.quality ? (
                  <p
                    className={`admin__message admin__message--${
                      entry.quality.level === 'POOR'
                        ? 'error'
                        : entry.quality.level === 'FAIR'
                          ? 'warn'
                          : 'ok'
                    }`}
                    data-quality={entry.quality.level}
                  >
                    {entry.quality.notes.join(' ')}
                  </p>
                ) : null}

                <details>
                  <summary className="admin__label"><AdminLabel value={"Focal point"} /></summary>
                  <FocalEditor
                    url={entry.url}
                    alt={entry.altEn ?? entry.altAr ?? ''}
                    focalX={entry.focalX}
                    focalY={entry.focalY}
                    action={setFocalPoint.bind(null, businessId, publicId, entry.id)}
                  />
                </details>

                <details>
                  <summary className="admin__label"><AdminLabel value={"Alt text"} /></summary>
                  <ActionForm
                    action={setAltText.bind(null, businessId, publicId, entry.id)}
                    submitLabel="Save alt text"
                  >
                    <TextField
                      name="altAr"
                      label="Arabic"
                      defaultValue={entry.altAr}
                      dir="rtl"
                      hint="What the image shows, for a visitor who cannot see it."
                    />
                    <TextField name="altEn" label="English" defaultValue={entry.altEn} dir="ltr" />
                  </ActionForm>
                </details>

                {(entry.categories.length || entry.items.length) ? <p className="admin__hint">
                  {[...entry.categories, ...entry.items].join(' · ')}
                </p> : <ActionButton
                  action={deleteMedia.bind(null, businessId, entry.id, publicId)}
                  label="Remove"
                  variant="danger"
                  confirm="Remove this unused image?"
                />}
              </figure>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
