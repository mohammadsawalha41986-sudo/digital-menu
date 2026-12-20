'use client';

import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { PhotoShapes } from './photo-shapes';
import { useState, useTransition } from 'react';
import { ActionButton, ActionForm, SelectField, TextField } from '../../../components';
import { duplicateCategoryAction } from '@/server/admin/structure-actions';
import type { ActionState } from '@/server/admin/actions';
import { SECTION_STYLES, SECTION_DEVICES, type SectionStyle, type DeviceSectionStyles, type SectionBannerPosition } from '@/templates/street-food/sabah/section-layout';

type FormAction = (state: ActionState, data: FormData) => Promise<ActionState>;
type Image = { id: string; url: string; label: string };
type Category = {
  id: string; key: string; nameAr: string; nameEn: string | null;
  descriptionAr: string | null; descriptionEn: string | null;
  isActive: boolean; isFeatured: boolean; parentId: string | null;
  imageMediaId: string | null; hasDishPhoto: boolean; archived: boolean; sortOrder: number;
  items: { id: string; nameAr: string; itemCode: string }[];
  displayStyle: SectionStyle; deviceStyles: DeviceSectionStyles;
  sectionBannerMediaId: string | null; sectionBannerPosition: SectionBannerPosition;
  saveLayout: FormAction; saveBanner: FormAction;
  save: FormAction; archive: () => Promise<ActionState>; remove: () => Promise<ActionState>;
};

export function CategoryWorkspace({ businessId, categories, images, create, reorder, move, upload, canEdit, canManage }: {
  businessId: string;
  categories: Category[];
  images: Image[];
  create: FormAction;
  reorder: (ids: string[]) => Promise<ActionState>;
  move: FormAction;
  upload: FormAction;
  canEdit: boolean;
  canManage: boolean;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [dragged, setDragged] = useState<string>();
  const [result, setResult] = useState<ActionState>({});
  const [pending, startTransition] = useTransition();
  const matches = categories.filter((category) => {
    const status = category.archived ? 'archived' : category.isActive ? 'visible' : 'hidden';
    return (filter === 'all' || filter === status) &&
      [category.nameAr, category.nameEn, category.key].join(' ').toLowerCase().includes(query.trim().toLowerCase());
  });

  function place(id: string, index: number) {
    const ids = categories.map((category) => category.id);
    ids.splice(ids.indexOf(id), 1);
    ids.splice(index, 0, id);
    startTransition(async () => {
      const response = await reorder(ids);
      setResult(response);
      if (response.ok) window.dispatchEvent(new Event('menu-saved'));
    });
  }

  return <section className="admin__panel">
    {canEdit && <details>
      <summary><AdminText ar={"إضافة قسم"} en={"Add category"} both={"إضافة قسم · Add category"} /></summary>
      <ActionForm action={create} submitLabel="إنشاء · Create">
        <CategoryFields images={images} parents={categories} />
      </ActionForm>
    </details>}
    <div className="admin__grid">
      <label className="admin__field"><AdminLabel value={"بحث الأقسام · Search categories"} /><input className="admin__input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <label className="admin__field"><AdminLabel value={"الحالة · Visibility"} /><select className="admin__select" value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="all"><AdminText ar={"الكل"} en={"All"} both={"الكل · All"} /></option><option value="visible"><AdminText ar={"ظاهر"} en={"Visible"} both={"ظاهر · Visible"} /></option>
          <option value="hidden"><AdminText ar={"مخفي"} en={"Hidden"} both={"مخفي · Hidden"} /></option><option value="archived"><AdminText ar={"مؤرشف"} en={"Archived"} both={"مؤرشف · Archived"} /></option>
        </select>
      </label>
    </div>
    {(result.error || result.message) && <p role="status">{result.error ?? result.message}</p>}
    {!matches.length && <p><AdminText ar={"لا توجد أقسام مطابقة"} en={"No matching categories"} both={"لا توجد أقسام مطابقة · No matching categories"} /></p>}
    <ol className="admin__form">
      {matches.map((category) => {
        const index = categories.indexOf(category);
        const children = categories.some((entry) => entry.parentId === category.id);
        const parent = categories.find((entry) => entry.id === category.parentId);
        return <li key={category.id} data-preview-category={category.key} className="admin__card" onDragOver={(event) => { if (dragged) event.preventDefault(); }}
          onDrop={(event) => { event.preventDefault(); if (dragged && dragged !== category.id && !pending) place(dragged, index); setDragged(undefined); }}>
          <div className="admin__actions">
            {canEdit && <button type="button" className="admin__button admin__button--secondary"
              draggable={!pending} onDragStart={(event) => { event.dataTransfer.setData('text/plain', category.id); setDragged(category.id); }}
              onDragEnd={() => setDragged(undefined)} disabled={pending} onClick={() => { if (index > 0) place(category.id, index - 1); }}
              aria-label={`تحريك لأعلى · Move up: ${category.nameAr}`}>↑</button>}
            {canEdit && <button type="button" className="admin__button admin__button--secondary" disabled={pending || index === categories.length - 1}
              onClick={() => place(category.id, index + 1)} aria-label={`تحريك لأسفل · Move down: ${category.nameAr}`}>↓</button>}
            <strong>{category.nameAr}{category.nameEn && ` · ${category.nameEn}`}</strong>
            <span>{category.items.length}<AdminLabel value={" أصناف · Dishes"} /></span>
            {!category.imageMediaId && !category.hasDishPhoto && <span className="admin__hint"><AdminText ar={"يحتاج إلى صورة"} en={"Image needed"} both={"يحتاج إلى صورة · Image needed"} /></span>}
            {parent && <span>{parent.nameAr} ›</span>}
            <span>{category.archived ? <AdminLabel value={"مؤرشف · Archived"} /> : category.isActive ? <AdminLabel value={"ظاهر · Visible"} /> : <AdminLabel value={"مخفي · Hidden"} />}</span>
          </div>
          {canEdit && <details>
            <summary><AdminText ar={"تعديل ومعاينة"} en={"Edit and preview"} both={"تعديل ومعاينة · Edit and preview"} /></summary>
            <ActionForm action={category.save} submitLabel="حفظ ونشر · Save and publish">
              <input type="hidden" name="key" value={category.key} />
              <input type="hidden" name="sortOrder" value={category.sortOrder} />
              <input type="hidden" name="isFeatured" value={category.isFeatured ? 'true' : ''} />
              <CategoryFields key={JSON.stringify([category.nameAr, category.imageMediaId])} category={category} images={images} parents={children ? [] : categories} />
            </ActionForm>
            <ActionForm action={upload} submitLabel="رفع وتعيين الغلاف · Upload and assign cover">
              <input type="hidden" name="categoryId" value={category.id} />
              <label className="admin__field"><AdminLabel value={"ملف الغلاف · Cover file"} /><input className="admin__input" name="file" type="file" required accept="image/jpeg,image/png,image/webp" />
              </label>
            </ActionForm>
          </details>}
          {canEdit && !category.archived && <details>
            <summary><AdminText ar="طريقة عرض الأصناف حسب الجهاز" en="Dish layout by device" /></summary>
            <ActionForm action={category.saveLayout} submitLabel="حفظ ونشر شكل الأصناف · Publish dish layout" keepValues>
              <div className="admin__grid">
                <LayoutSelect name="displayStyle" label="الشكل الأساسي · Default layout" value={category.displayStyle} />
                {SECTION_DEVICES.map(device => <LayoutSelect key={device} name={device}
                  label={{mobile:'الجوال · Mobile',tablet:'التابلت · Tablet',desktop:'الكمبيوتر · Desktop'}[device]}
                  value={category.deviceStyles[device]} inherit />)}
                <PhotoShapes selected={category.deviceStyles.photoShape} />
              </div>
            </ActionForm>
          </details>}
          {canEdit && !category.archived && <details>
            <summary><AdminText ar="بانر القسم" en="Section banner" /></summary>
            <SectionBannerEditor category={category} images={images} />
          </details>}
          {canEdit && category.items.length > 0 && matches.length > 0 && categories.some((entry) => entry.id !== category.id && !entry.archived) && <details>
            <summary><AdminText ar={"نقل الأصناف"} en={"Move dishes"} both={"نقل الأصناف · Move dishes"} /></summary>
            <ActionForm action={move} submitLabel="نقل · Move">
              <div className="admin__grid">
                {category.items.map((item) => <label key={item.id}><input type="checkbox" name="itemId" data-preview-key={item.itemCode} value={item.id} /> {item.nameAr} · {item.itemCode}</label>)}
              </div>
              <SelectField name="targetId" label="القسم المستهدف · Target category" options={categories.filter((entry) => entry.id !== category.id && !entry.archived).map((entry) => ({ value: entry.id, previewKey:entry.key, label: entry.nameAr }))} />
            </ActionForm>
          </details>}
          {canEdit && <ActionForm action={duplicateCategoryAction} submitLabel="نسخ القسم وأصنافه · Duplicate category and dishes">
            <input type="hidden" name="businessId" value={businessId} />
            <input type="hidden" name="categoryId" value={category.id} />
          </ActionForm>}
          {canManage && <div className="admin__actions">
            <ActionButton action={category.archive} label={category.archived ? 'استعادة · Restore' : 'أرشفة · Archive'} />
            {category.items.length === 0 && !children && <ActionButton action={category.remove} label="حذف قسم فارغ · Delete empty category" />}
          </div>}
        </li>;
      })}
    </ol>
  </section>;
}

function CategoryFields({ category, images, parents }: { category?: Category; images: Image[]; parents: Category[] }) {
  const [coverId, setCoverId] = useState(category?.imageMediaId ?? '');
  const cover = images.find(({ id }) => coverId === id);
  return <>
    <div className="admin__grid">
      <TextField name="nameAr" label="الاسم بالعربية · Arabic name" defaultValue={category?.nameAr} required dir="rtl" />
      <TextField name="nameEn" label="الاسم بالإنجليزية · English name" defaultValue={category?.nameEn ?? ''} />
      <label className="admin__field"><AdminLabel value={"الوصف بالعربية · Arabic description"} /><textarea className="admin__input" name="descriptionAr" dir="rtl" maxLength={1000} defaultValue={category?.descriptionAr ?? ''} />
      </label>
      <label className="admin__field"><AdminLabel value={"الوصف بالإنجليزية · English description"} /><textarea className="admin__input" name="descriptionEn" dir="ltr" maxLength={1000} defaultValue={category?.descriptionEn ?? ''} />
      </label>
      <SelectField name="parentId" label="القسم الرئيسي · Parent category" defaultValue={category?.parentId ?? ''} options={[
        { value: '', label: 'قسم رئيسي · Main category' },
        ...parents.filter((entry) => entry.id !== category?.id && !entry.parentId && !entry.archived)
          .map((entry) => ({ value: entry.id, previewKey:entry.key, label: entry.nameAr })),
      ]} />
      <SelectField name="isActive" label="الظهور · Visibility" defaultValue={category?.isActive ? 'true' : 'false'} options={[
        { value: 'false', label: 'مخفي · Hidden' }, ...category?.archived ? [] : [{ value: 'true', label: 'ظاهر · Visible' }],
      ]} />
      <label className="admin__field"><AdminLabel value={"صورة الغلاف · Cover image"} /><select className="admin__select" name="imageMediaId" value={coverId} onChange={(event) => setCoverId(event.target.value)}>
          <option value=""><AdminText ar={"صورة صنف تلقائيًا"} en={"Automatic dish photo"} both={"صورة صنف تلقائيًا · Automatic dish photo"} /></option>
          {images.map((image) => <option key={image.id} data-image={image.url} value={image.id}>{image.label}</option>)}
        </select>
      </label>
    </div>
    {cover && <div className="admin__qr-preview">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={cover.url} alt={cover.label} loading="lazy" />
    </div>}
  </>;
}

const layoutLabels: Record<SectionStyle, string> = {
  auto: 'تلقائي · Auto', grid: 'بطاقات · Cards', large: 'صور كبيرة · Large photos',
  list: 'قائمة · List', carousel: 'سلايدر · Slider', featured: 'طبق مميز أولاً · Featured first',
};
function LayoutSelect({ name, label, value, inherit = false }: { name: string; label: string; value: SectionStyle | 'inherit'; inherit?: boolean }) {
  return <label className="admin__field"><AdminLabel value={label} />
    <select className="admin__select" name={name} defaultValue={value}>
      {inherit ? <option value="inherit">حسب الشكل الأساسي · Inherit default</option> : null}
      {SECTION_STYLES.map(style => <option key={style} value={style}>{layoutLabels[style]}</option>)}
    </select>
  </label>;
}

function SectionBannerEditor({ category, images }: { category: Category; images: Image[] }) {
  const savedId = category.sectionBannerMediaId ?? '';
  const [selection, setSelection] = useState({ saved: savedId, selected: savedId });
  if (selection.saved !== savedId) setSelection({ saved: savedId, selected: savedId });
  const mediaId = selection.saved === savedId ? selection.selected : savedId;
  const image = images.find(item => item.id === mediaId);
  return <ActionForm action={category.saveBanner} submitLabel="حفظ ونشر البانر · Publish banner">
    <div className="admin__grid">
      <label className="admin__field"><AdminText ar="اختيار صورة من المعرض" en="Choose image from library" />
        <select className="admin__select" name="mediaId" value={mediaId} onChange={event => setSelection({ saved: savedId, selected: event.target.value })}>
          <option value="">بدون بانر · No banner</option>
          {images.map(image => <option key={image.id} data-image={image.url} value={image.id}>{image.label}</option>)}
        </select>
      </label>
      <label className="admin__field"><AdminText ar="موضع البانر" en="Banner placement" />
        <select className="admin__select" name="position" defaultValue={category.sectionBannerPosition}>
          <option value="before">قبل الأصناف · Before dishes</option><option value="after">بعد القسم · After section</option><option value="hidden">مخفي · Hidden</option>
        </select>
      </label>
      <label className="admin__field"><AdminText ar="أو رفع صورة جديدة" en="Or upload a new image" /><input className="admin__input" name="file" type="file" accept="image/jpeg,image/png,image/webp" /></label>
    </div>
    {image ? <div className="admin__qr-preview">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.url} alt={image.label} loading="lazy" style={{ width: '100%', maxHeight: 180, objectFit: 'contain' }} />
    </div> : null}
    <p className="admin__hint"><AdminText ar="الصورة تعرض كاملة دون قص، واختيار ملف جديد يستبدل البانر دون حذف الصورة القديمة من المعرض." en="The entire image is visible; uploading a new file does not delete the old library image." /></p>
  </ActionForm>;
}
