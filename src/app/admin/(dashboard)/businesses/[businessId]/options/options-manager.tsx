'use client';

import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { OptionPreview } from '../menu-workspace';
import { startTransition, useActionState, useContext, useEffect, useState } from 'react';
import type { ActionState } from '@/server/admin/actions';

interface Option {
  key?: string;
  nameAr: string;
  nameEn: string;
  price: string;
  /** Calorie difference as typed; empty is unknown. */
  calories?: string;
  /** How many of this option one dish may carry. */
  maxQty?: number;
  isDefault: boolean;
  isActive?: boolean;
}

interface Group {
  key?: string;
  nameAr: string;
  nameEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  required: boolean;
  /** For a required group: how many must be picked. */
  min?: number;
  max: number;
  options: Option[];
  items: string[];
}

interface Section {
  key: string;
  name: string;
  dishes: { code: string; name: string }[];
}

type Action = (previous: ActionState, formData: FormData) => Promise<ActionState>;

/** Starting points for the groups restaurants make most. */
const PRESETS: { label: string; hint: string; group: Group }[] = [
  {
    label: 'الحجم',
    hint: 'وسط / كبير بسعر مختلف',
    group: {
      nameAr: 'الحجم',
      nameEn: 'Size',
      required: true,
      max: 1,
      options: [
        { nameAr: 'وسط', nameEn: 'Medium', price: '', isDefault: true },
        { nameAr: 'كبير', nameEn: 'Large', price: '', isDefault: false },
      ],
      items: [],
    },
  },
  {
    label: 'اختيار إجباري',
    hint: 'مثل نوع الرز مع الوجبة',
    group: {
      nameAr: 'نوع الرز',
      nameEn: 'Rice',
      required: true,
      max: 1,
      options: [
        { nameAr: 'رز أبيض', nameEn: 'White rice', price: '', isDefault: false },
        { nameAr: 'رز مندي', nameEn: 'Mandi rice', price: '', isDefault: false },
      ],
      items: [],
    },
  },
  {
    label: 'إضافات',
    hint: 'جبنة، صوص… يختار أكثر من واحد',
    group: {
      nameAr: 'إضافات',
      nameEn: 'Extras',
      required: false,
      max: 3,
      options: [
        { nameAr: 'جبنة', nameEn: 'Cheese', price: '', isDefault: false },
        { nameAr: 'ثومية', nameEn: 'Garlic sauce', price: '', isDefault: false },
      ],
      items: [],
    },
  },
  {
    label: 'مشروبات',
    hint: 'اختر مشروبين — يمكن تكرار نفس المشروب',
    group: {
      nameAr: 'اختر المشروب',
      nameEn: 'Choose your drink',
      required: true,
      min: 2,
      max: 2,
      options: [
        { nameAr: 'بيبسي', nameEn: 'Pepsi', price: '', maxQty: 2, isDefault: false },
        { nameAr: 'سفن أب', nameEn: '7Up', price: '', maxQty: 2, isDefault: false },
        { nameAr: 'ماء', nameEn: 'Water', price: '', calories: '0', maxQty: 2, isDefault: false },
      ],
      items: [],
    },
  },
  {
    label: 'استبدال',
    hint: 'مثل رز بدل البطاطا',
    group: {
      nameAr: 'استبدال',
      nameEn: 'Swap',
      required: false,
      max: 1,
      options: [{ nameAr: 'رز بدل البطاطا', nameEn: 'Rice instead of fries', price: '', isDefault: false }],
      items: [],
    },
  },
];

const BLANK_OPTION: Option = { nameAr: '', nameEn: '', price: '', isDefault: false };

export function OptionsManager({
  currency,
  sections,
  groups,
  saveAction,
  deleteAction,
  duplicateAction,
}: {
  currency: string;
  sections: Section[];
  groups: Group[];
  saveAction: Action;
  deleteAction: Action;
  duplicateAction: Action;
}) {
  const [copyState, copy, copying] = useActionState<ActionState, FormData>(duplicateAction, {});
  // The group open in the editor: an existing one (by key) or a new draft.
  const [editing, setEditing] = useState<{ group: Group; isNew: boolean } | null>(null);
  const [deleteState, remove, deleting] = useActionState<ActionState, FormData>(deleteAction, {});
  const dishName = new Map(sections.flatMap((section) => section.dishes.map((dish) => [dish.code, dish.name])));

  return (
    <>
      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminText ar={"مجموعة جديدة"} en={"New group"} both={"مجموعة جديدة · New group"} /></h2>
        <div className="options__presets">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="options__preset"
              onClick={() => setEditing({ group: structuredClone(preset.group), isNew: true })}
            >
              <strong>{preset.label}</strong>
              <span>{preset.hint}</span>
            </button>
          ))}
        </div>
      </section>

      {editing ? (
        <Editor
          key={editing.group.key ?? 'new'}
          initial={editing.group}
          isNew={editing.isNew}
          currency={currency}
          sections={sections}
          action={saveAction}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminLabel value={"المجموعات · Groups ("} />{groups.length})</h2>
        {copyState.error ? (
          <p className="admin__message admin__message--error" role="alert">
            {copyState.error}
          </p>
        ) : copyState.ok ? (
          <p className="admin__hint" role="status">
            {copyState.message}
          </p>
        ) : null}
        {deleteState.error ? (
          <p className="admin__message admin__message--error" role="alert">
            {deleteState.error}
          </p>
        ) : null}
        {groups.length === 0 ? (
          <p className="admin__empty"><AdminLabel value={"لا توجد مجموعات بعد. ابدأ من أحد الأشكال بالأعلى."} /></p>
        ) : (
          <ul className="options__list">
            {groups.map((group) => (
              <li key={group.key} className="options__group" data-option-group={group.nameAr}>
                <div className="options__group-head">
                  <strong>{group.nameAr}</strong>
                  <span className="admin__hint">{rule(group)}</span>
                </div>
                <p className="options__chips">
                  {group.options.map((option) => (
                    <span key={option.key} className="options__chip">
                      {option.nameAr}
                      {option.price ? ` +${option.price}` : ''}
                    </span>
                  ))}
                </p>
                <p className="admin__hint">
                  {group.items.length === 0
                    ? <AdminLabel value={"ليست على أي طبق بعد · on no dish yet"} />
                    : `على ${group.items.length} ${group.items.length === 1 ? 'طبق' : 'أطباق'}: ` +
                      group.items
                        .slice(0, 4)
                        .map((code) => dishName.get(code) ?? code)
                        .join('، ') +
                      (group.items.length > 4 ? '…' : '')}
                </p>
                <div className="options__group-actions">
                  <button
                    type="button"
                    className="admin__button admin__button--small"
                    onClick={() => setEditing({ group: structuredClone(group), isNew: false })}
                  ><AdminLabel value={"تعديل · Edit"} /></button>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      startTransition(() => copy(data));
                    }}
                  >
                    <input type="hidden" name="key" value={group.key} />
                    <button type="submit" className="admin__button admin__button--small admin__button--secondary" disabled={copying}><AdminText ar={"نسخة مستقلة"} en={"Duplicate"} both={"نسخة مستقلة · Duplicate"} /></button>
                  </form>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!window.confirm(`حذف «${group.nameAr}» من كل الأطباق؟`)) return;
                      const data = new FormData(event.currentTarget);
                      startTransition(() => remove(data));
                    }}
                  >
                    <input type="hidden" name="key" value={group.key} />
                    <button type="submit" className="admin__button admin__button--small admin__button--danger" disabled={deleting}><AdminText ar={"حذف"} en={"Delete"} both={"حذف · Delete"} /></button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function rule(group: Group) {
  const pick = group.max === 1 ? 'اختيار واحد' : `حتى ${group.max} اختيارات`;
  const min = group.required && (group.min ?? 1) > 1 ? ` · ${group.min} على الأقل` : '';
  return `${group.required ? 'إجباري' : 'اختياري'}${min} · ${pick}`;
}

function Editor({
  initial,
  isNew,
  currency,
  sections,
  action,
  onClose,
}: {
  initial: Group;
  isNew: boolean;
  currency: string;
  sections: Section[];
  action: Action;
  onClose: () => void;
}) {
  const [group, setGroup] = useState<Group>(initial);
  const preview = useContext(OptionPreview);
  useEffect(() => {
    const number = (v: string) => Number(v.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632)).replace('٫', '.')) || 0;
    preview({
      choices: {
        ids: group.items,
        group: {
          key: group.key || 'draft-group',
          nameAr: group.nameAr,
          nameEn: group.nameEn || group.nameAr,
          descriptionAr: group.descriptionAr,
          descriptionEn: group.descriptionEn || group.descriptionAr,
          min: group.required ? Math.max(1, group.min ?? 1) : 0,
          max: group.max,
          options: group.options.filter(o => o.isActive !== false).map((o, i) => ({
            key: o.key || 'draft-option-' + i,
            nameAr: o.nameAr, nameEn: o.nameEn || o.nameAr,
            price: number(o.price), isDefault: o.isDefault,
            maxQty: o.maxQty, calories: o.calories ? number(o.calories) : null,
          })),
        },
      },
    });
    return () => preview(undefined);
  }, [group, preview]);
  const [state, submit, isPending] = useActionState<ActionState, FormData>(action, {});
  const single = group.max === 1;
  // A new group, once saved, appears in the list below; closing the draft
  // keeps a second save from creating it twice.
  useEffect(() => {
    if (state.ok && isNew) onClose();
  }, [state, isNew, onClose]);
  const update = (patch: Partial<Group>) => setGroup((current) => ({ ...current, ...patch }));
  const setOption = (index: number, patch: Partial<Option>) =>
    update({
      options: group.options.map((option, at) => {
        if (at === index) return { ...option, ...patch };
        // A single choice has one default: picking one clears the others.
        return patch.isDefault && single ? { ...option, isDefault: false } : option;
      }),
    });
  const toggleDishes = (codes: string[], on: boolean) =>
    update({
      items: on
        ? Array.from(new Set([...group.items, ...codes]))
        : group.items.filter((code) => !codes.includes(code)),
    });

  return (
    <AdminAttributes><section className="admin__panel options__editor" aria-label="Group editor">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          // A shared group changes on every dish it is on: say so first.
          const shared = initial.items.length;
          if (
            !isNew &&
            shared > 1 &&
            !window.confirm(
              `هذا التعديل سيظهر على ${shared} أطباق تستخدم هذه المجموعة. لتعديل طبق واحد فقط استخدم «نسخة مستقلة». متابعة؟`,
            )
          ) {
            return;
          }
          const data = new FormData();
          data.set('group', JSON.stringify(group));
          startTransition(() => submit(data));
        }}
      >
        <h2 className="admin__panel-title">{isNew ? <AdminLabel value={"مجموعة جديدة"} /> : `تعديل «${initial.nameAr}»`}</h2>

        <div className="options__names">
          <label className="admin__field">
            <span><AdminText ar={"الاسم"} en={"Name (AR)"} both={"الاسم · Name (AR)"} /></span>
            <input className="admin__input" value={group.nameAr} onChange={(event) => update({ nameAr: event.target.value })} required />
          </label>
          <label className="admin__field">
            <span><AdminLabel value={"Name (EN)"} /></span>
            <input className="admin__input" dir="ltr" value={group.nameEn} onChange={(event) => update({ nameEn: event.target.value })} />
          </label>
        </div>

        <div className="options__names">
          <label className="admin__field">
            <span><AdminText ar={"وصف قصير (اختياري)"} en={"Note (AR)"} both={"وصف قصير (اختياري) · Note (AR)"} /></span>
            <AdminAttributes><input
              className="admin__input"
              value={group.descriptionAr ?? ''}
              placeholder="مثال: مشروب واحد مجاني مع الوجبة"
              onChange={(event) => update({ descriptionAr: event.target.value })}
            /></AdminAttributes>
          </label>
          <label className="admin__field">
            <span><AdminLabel value={"Note (EN)"} /></span>
            <input className="admin__input" dir="ltr" value={group.descriptionEn ?? ''} onChange={(event) => update({ descriptionEn: event.target.value })} />
          </label>
        </div>

        {!isNew && initial.items.length > 1 ? (
          <p className="admin__hint" data-shared-warning=""><AdminLabel value={"⚠ مستخدمة على "} />{initial.items.length}<AdminLabel value={" أطباق: أي تعديل هنا يظهر عليها كلها. · Shared by "} />{initial.items.length}<AdminLabel value={" dishes."} /></p>
        ) : null}

        <div className="options__rules">
          <label className="options__check">
            <input type="checkbox" checked={group.required} onChange={(event) => update({ required: event.target.checked })} /><AdminLabel value={"إجباري — لا يُضاف الطبق للطلب قبل الاختيار · Required"} /></label>
          {group.required && !single ? (
            <label className="options__check"><AdminLabel value={"عدد الاختيارات المطلوبة على الأقل"} /><AdminAttributes><input
                type="number"
                min={1}
                max={group.max}
                className="admin__input options__max"
                value={group.min ?? 1}
                onChange={(event) => update({ min: Math.max(1, Math.min(group.max, Number(event.target.value) || 1)) })}
                aria-label="At least"
              /></AdminAttributes>
            </label>
          ) : null}
          <label className="options__check">
            <input type="radio" name="pick" checked={single} onChange={() => update({ max: 1 })} /><AdminLabel value={"اختيار واحد فقط · One choice"} /></label>
          <label className="options__check">
            <input type="radio" name="pick" checked={!single} onChange={() => update({ max: Math.max(2, group.options.length) })} /><AdminLabel value={"أكثر من اختيار، حتى"} /><AdminAttributes><input
              type="number"
              min={2}
              className="admin__input options__max"
              value={single ? 2 : group.max}
              disabled={single}
              onChange={(event) => update({ max: Math.max(2, Number(event.target.value) || 2) })}
              aria-label="Up to"
            /></AdminAttributes>
          </label>
        </div>

        <fieldset className="options__rows">
          <legend><AdminText ar={"الخيارات"} en={"Options"} both={"الخيارات · Options"} /></legend>
          <p className="admin__hint"><AdminLabel value={"السعر هو الزيادة على سعر الطبق ("} />{currency}<AdminLabel value={"). اتركه فارغاً إذا كان مجانياً. مثال: الطبق 15 والكبير +5 = 20."} /></p>
          <p className="admin__hint"><AdminLabel value={"السعرات: فرق السعرات عن الطبق الأساسي — الإضافة بسعراتها (+120)، والبديل بالفرق فقط (بدون رز: −350). اتركها فارغة إن لم تكن معروفة؛ لا تُخمَّن. «حتى ×» يسمح للعميل بأخذ نفس الخيار أكثر من مرة (مشروبان)."} /></p>
          {group.options.map((option, index) => (
            <div key={index} className="options__row" data-option-row>
              <AdminAttributes><input
                className="admin__input"
                placeholder="الاسم بالعربي"
                aria-label={`خيار ${index + 1} — الاسم`}
                value={option.nameAr}
                onChange={(event) => setOption(index, { nameAr: event.target.value })}
              /></AdminAttributes>
              <AdminAttributes><input
                className="admin__input"
                dir="ltr"
                placeholder="English"
                aria-label={`Option ${index + 1} — English`}
                value={option.nameEn}
                onChange={(event) => setOption(index, { nameEn: event.target.value })}
              /></AdminAttributes>
              <input
                className="admin__input options__price"
                inputMode="decimal"
                dir="ltr"
                placeholder="+0"
                aria-label={`خيار ${index + 1} — السعر`}
                value={option.price}
                onChange={(event) => setOption(index, { price: event.target.value })}
              />
              <input
                className="admin__input options__price"
                inputMode="numeric"
                dir="ltr"
                placeholder="kcal"
                aria-label={`خيار ${index + 1} — سعرات حرارية`}
                value={option.calories ?? ''}
                onChange={(event) => setOption(index, { calories: event.target.value })}
              />
              {single ? null : (
                <AdminAttributes><label className="options__check" title="How many of this one option a customer may take"><AdminLabel value={"حتى ×"} /><input
                    type="number"
                    min={1}
                    max={Math.max(1, group.max)}
                    className="admin__input options__max"
                    aria-label={`خيار ${index + 1} — أقصى كمية`}
                    value={option.maxQty ?? 1}
                    onChange={(event) =>
                      setOption(index, { maxQty: Math.max(1, Math.min(group.max, Number(event.target.value) || 1)) })
                    }
                  />
                </label></AdminAttributes>
              )}
              <label className="options__check options__default">
                <input
                  type="checkbox"
                  checked={option.isDefault}
                  onChange={(event) => setOption(index, { isDefault: event.target.checked })}
                /><AdminLabel value={"مختار مسبقاً"} /></label>
              <AdminAttributes><label className="options__check" title="Unavailable options are hidden from customers">
                <input
                  type="checkbox"
                  checked={option.isActive ?? true}
                  onChange={(event) => setOption(index, { isActive: event.target.checked })}
                /><AdminLabel value={"متوفر"} /></label></AdminAttributes>
              <button
                type="button"
                className="admin__button admin__button--small admin__button--secondary"
                aria-label={`حذف الخيار ${index + 1}`}
                onClick={() => update({ options: group.options.filter((_, at) => at !== index) })}
              >
                ✕
              </button>
            </div>
          ))}
          <button
            type="button"
            className="admin__button admin__button--small admin__button--secondary"
            onClick={() => update({ options: [...group.options, { ...BLANK_OPTION }] })}
          ><AdminLabel value={"+ خيار · Add option"} /></button>
        </fieldset>

        <fieldset className="options__dishes">
          <legend><AdminLabel value={"على أي أطباق؟ · On which dishes? ("} />{group.items.length})</legend>
          {sections.map((section) => {
            const codes = section.dishes.map((dish) => dish.code);
            const all = codes.every((code) => group.items.includes(code));
            return (
              <div key={section.key} className="options__section">
                <label className="options__check options__section-all">
                  <input type="checkbox" checked={all} onChange={(event) => toggleDishes(codes, event.target.checked)} />
                  <strong>{section.name}</strong><AdminLabel value={" — كل القسم"} /></label>
                <div className="options__dish-list">
                  {section.dishes.map((dish) => (
                    <label key={dish.code} className="options__check">
                      <input
                        type="checkbox"
                        checked={group.items.includes(dish.code)}
                        onChange={(event) => toggleDishes([dish.code], event.target.checked)}
                      />
                      {dish.name}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </fieldset>

        <div className="options__footer">
          <button type="submit" className="admin__button" disabled={isPending}>
            {isPending ? '…' : <AdminLabel value={"حفظ · Save"} />}
          </button>
          <button type="button" className="admin__button admin__button--secondary" onClick={onClose}><AdminText ar={"إغلاق"} en={"Close"} both={"إغلاق · Close"} /></button>
          {state.error ? (
            <span className="admin__message admin__message--error" role="alert">
              {state.error}
            </span>
          ) : state.ok ? (
            <span className="admin__hint" role="status">
              {state.message}
            </span>
          ) : null}
        </div>
      </form>
    </section></AdminAttributes>
  );
}
