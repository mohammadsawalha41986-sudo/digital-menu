'use client';

import { AdminAttributes, AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { useState } from 'react';
import { STOREFRONT_PRESETS, type StorefrontPreset } from '@/templates/street-food/sabah/storefront-presets';

export function StorefrontPreview({ businessId, initialPreset, initialRecommended }: {
  businessId: string;
  initialPreset: StorefrontPreset;
  initialRecommended: boolean;
}) {
  const [preset, setPreset] = useState(initialPreset);
  const [recommended, setRecommended] = useState(initialRecommended);
  const [lang, setLang] = useState('ar');
  const url = `/admin/preview/${encodeURIComponent(businessId)}?${new URLSearchParams({ lang, preset, recommended: recommended ? '1' : '0' })}`;
  return (
    <AdminAttributes><aside className="design__preview" aria-label="Preview">
      <p className="admin__metric-label"><AdminText ar={"معاينة بدون حفظ"} en={"Preview without saving"} both={"معاينة بدون حفظ · Preview without saving"} /></p>
      <label className="admin__field"><AdminLabel value={"قالب المعاينة · Preview template"} /><select className="admin__select" value={preset} onChange={e => setPreset(e.target.value as StorefrontPreset)}>
          {STOREFRONT_PRESETS.map(entry => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
        </select>
      </label>
      <label className="admin__field"><span><input type="checkbox" checked={recommended} onChange={e => setRecommended(e.target.checked)} /><AdminLabel value={" تخطيط القالب · Preview recommended layout"} /></span></label>
      <label className="admin__field"><AdminLabel value={"لغة المعاينة · Preview language"} /><select className="admin__select" value={lang} onChange={e => setLang(e.target.value)}>
          <option value="ar"><AdminLabel value={"العربية"} /></option><option value="en"><AdminLabel value={"English"} /></option>
        </select>
      </label>
      <AdminAttributes><iframe src={url} title="Menu preview" width={390} height={760} /></AdminAttributes>
      <a href={url} target="_blank" rel="noopener" className="admin__button admin__button--secondary"><AdminText ar={"فتح معاينة الكمبيوتر"} en={"Open full preview"} both={"فتح معاينة الكمبيوتر · Open full preview"} /></a>
      <button type="button" className="admin__button admin__button--secondary" onClick={() => { setPreset(initialPreset); setRecommended(initialRecommended); setLang('ar'); }}><AdminLabel value={"استعادة الإعداد الحالي · Reset preview"} /></button>
    </aside></AdminAttributes>
  );
}
