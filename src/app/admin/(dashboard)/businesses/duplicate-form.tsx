'use client';

import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { useState } from 'react';
import { ActionForm, TextField } from '../components';
import type { ActionState } from '@/server/admin/actions';

const options = [
  ['catalogue', 'الأقسام والأصناف والخيارات والأسعار · Categories, dishes, options and prices'],
  ['images', 'مكتبة الصور · Media library'],
  ['branding', 'الهوية وإعدادات المنيو · Branding and storefront settings'],
  ['offers', 'العروض · Offers'],
  ['channelPrices', 'أسعار قنوات البيع · Channel prices'],
] as const;

export function DuplicateRestaurantForm({ action, categories, items, branches = [], fromBranch = false, summary }: {
  action: (state: ActionState, data: FormData) => Promise<ActionState>;
  categories: number;
  items: number;
  branches?: { id: string; nameAr: string; nameEn: string | null }[];
  fromBranch?: boolean;
  summary?: string;
}) {
  const [mode, setMode] = useState('restaurant');
  const [branchMode, setBranchMode] = useState('all');
  const [selected, setSelected] = useState<string[]>(options.map(([key]) => key));
  return <details>
    <summary>{summary ?? 'نسخ المطعم بالكامل · Duplicate restaurant'}</summary>
    <ActionForm action={action} submitLabel="إنشاء نسخة مسودة · Create draft copy" keepValues>
      <label className="admin__field"><AdminLabel value={"نوع النسخة · Copy destination"} /><select className="admin__input" name="mode" value={mode} onChange={(event) => setMode(event.target.value)}>
          <option value="restaurant"><AdminText ar={"نسخ كمطعم مستقل"} en={"Independent restaurant"} both={"نسخ كمطعم مستقل · Independent restaurant"} /></option>
          <option value="workspace"><AdminText ar={"نسخ كفرع مستقل"} en={"Independent branch"} both={"نسخ كفرع مستقل · Independent branch"} /></option>
        </select>
      </label>
      <div className="admin__grid">
        <TextField label="اسم المطعم بالعربية · Arabic restaurant name" name="nameAr" required dir="rtl" />
        <TextField label="اسم المطعم بالإنجليزية · English restaurant name" name="nameEn" />
        <TextField label="مفتاح المطعم الجديد · New restaurant key" name="slug" required />
        {mode === 'restaurant' && !fromBranch && <TextField label="اسم الفرع الأول (اختياري) · First branch (optional)" name="branchName" />}
      </div>
      {mode === 'restaurant' && !fromBranch && <>
      <label className="admin__field"><AdminLabel value={"الفروع · Branches to copy"} /><select className="admin__input" name="branches" value={branchMode} onChange={(event) => setBranchMode(event.target.value)}>
          <option value="all"><AdminText ar={"كل الفروع"} en={"All branches"} both={"كل الفروع · All branches"} /></option>
          <option value="none"><AdminText ar={"المطعم فقط"} en={"Restaurant only"} both={"المطعم فقط · Restaurant only"} /></option>
          {branches.length > 0 && <option value="selected"><AdminText ar={"فروع محددة"} en={"Selected branches"} both={"فروع محددة · Selected branches"} /></option>}
        </select>
      </label>
      {branchMode === 'selected' && branches.map((branch) => <label key={branch.id}>
        <input type="checkbox" name="branchIds" value={branch.id} /> {branch.nameAr}{branch.nameEn ? ` · ${branch.nameEn}` : ''}
      </label>)}
      <label><input type="checkbox" checked={selected.length === options.length}
        onChange={(event) => setSelected(event.target.checked ? options.map(([key]) => key) : [])} /><AdminLabel value={" تحديد الكل · Select all"} /></label>
      <div className="admin__grid">
        {options.map(([key, label]) => <label key={key}>
          <input type="checkbox" name="options" value={key} checked={selected.includes(key)} onChange={(event) =>
            setSelected(event.target.checked ? [...selected, key] : selected.filter((entry) => entry !== key))} /> {label}
        </label>)}
      </div>
      <p>{selected.includes('catalogue') ? categories : 0}<AdminLabel value={" أقسام · Categories / "} />{selected.includes('catalogue') ? items : 0}<AdminLabel value={" أصناف · Dishes"} /></p>
      </>}
    </ActionForm>
  </details>;
}
