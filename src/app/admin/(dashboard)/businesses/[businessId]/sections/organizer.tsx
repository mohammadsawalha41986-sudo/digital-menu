'use client';
import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripVertical, SlidersHorizontal } from 'lucide-react';
import { AdminText, useAdminLocale } from '@/app/admin/locale';
import { COLLECTIONS } from '@/templates/street-food/sabah/collections';
import type { SectionPlan } from '@/templates/street-food/sabah/section-plan';
import styles from './organizer.module.css';

type Named = { nameAr: string; nameEn: string | null };
export type Group = Named & {
  id: string;
  menu: string;
  title: string;
  items: (Named & { itemCode: string })[];
};

export function Organizer({ groups, initial }: { groups: Group[]; initial: SectionPlan | null }) {
  const { t } = useAdminLocale();
  const field = useRef<HTMLInputElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState('');
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState('');
  const [drag, setDrag] = useState('');
  const list = [
    ...COLLECTIONS.map((c) => ({
      id: 'auto:' + c.id,
      nameAr: c.ar,
      nameEn: c.en,
      items: [],
      title: '',
      menu: '',
    })),
    ...groups,
  ];
  const choices = groups.flatMap((g) => g.items.map((item) => ({ ...item, source: g })));
  const [plan, setPlan] = useState<SectionPlan | null>(() => {
    if (!initial) return null;
    const codes = new Set(choices.map((i) => i.itemCode));
    const saved = initial
      .filter((r) => list.some((g) => g.id === r.id))
      .map((r) => ({ ...r, dishes: r.dishes?.filter((id) => codes.has(id)) ?? null }));
    return [
      ...saved,
      ...list.filter((g) => !saved.some((r) => r.id === g.id)).map((g) => ({ id: g.id, dishes: null })),
    ];
  });
  const order = plan ?? list.map((g) => ({ id: g.id, dishes: null }));
  function update(next: SectionPlan | null, focus: string, menu?:string) {
    const input = field.current!;
    input.value = JSON.stringify(next);
    input.dataset.planFocus = focus;
    input.dataset.previewMenu = new Set(groups.map(g=>g.menu)).size>1 ? menu || list.find((g) => g.id === focus)?.menu || '' : '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    setPlan(next);
  }
  function move(from: number, to: number) {
    if (from === to || to < 0 || from < 0) return;
    const next = order.slice();
    const [row] = next.splice(from, 1);
    if (!row) return;
    next.splice(to, 0, row);
    update(next, row.id);
  }
  function select(id: string, dishes: string[] | null, menu?:string) {
    update(
      order.map((row) => (row.id === id ? { id, dishes } : row)),
      id,menu,
    );
  }
  const label = (item: Named) => t(item.nameAr + ' · ' + (item.nameEn || item.nameAr));
  return (
    <div data-organizer className={styles.wrap}>
      <input ref={field} type="hidden" name="sectionPlan" value={JSON.stringify(plan)} readOnly />
      <div className={styles.header}>
        <strong>
          <AdminText ar="ترتيب الأقسام واختيار الأطباق" en="Section order and dishes" />
        </strong>
        <button type="button" disabled={!plan} onClick={() => update(null, '')}>
          <AdminText ar="استعادة الترتيب والاختيارات التلقائية" en="Restore default order and selections" />
        </button>
      </div>
      <p className="admin__hint">
        <AdminText
          ar="اسحب من المقبض أو استخدم الأسهم. هذا الترتيب يتقدّم على ترتيب الأقسام العادية. يظهر للزبائن بعد الحفظ والنشر فقط."
          en="Drag a handle or use the arrows. This order overrides regular section order once published."
        />
      </p>
      <div ref={rows} className={styles.rows}>
        {order.map(({ id, dishes }, index) => {
          const group = list.find((g) => g.id === id)!;
          const auto = id.startsWith('auto:');
          const expanded = open === id;
          const filtered = !expanded ? [] : choices.filter(
            (item) =>
              (!group.menu || group.menu === item.source.menu) &&
              [item.nameAr, item.nameEn, item.source.nameAr, item.source.nameEn, item.itemCode]
                .join(' ')
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
          );
          return (
            <div
              key={id}
              data-arrange={id}
              className={styles.row}
              data-target={target === id}
              data-drag={drag === id}
            >
              <div className={styles.line}>
                <button
                  type="button"
                  className={styles.grip}
                  aria-label={t('سحب · Drag') + ' ' + label(group)}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDrag(id);
                  }}
                  onPointerMove={(e) => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const box = rows.current!.getBoundingClientRect();
                    if (e.clientY > box.bottom - 35) rows.current!.scrollTop += 18;
                    if (e.clientY < box.top + 35) rows.current!.scrollTop -= 18;
                    setTarget(
                      document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-arrange]')
                        ?.dataset.arrange ?? '',
                    );
                  }}
                  onPointerUp={() => {
                    if (drag === id)
                      move(
                        index,
                        order.findIndex((r) => r.id === target),
                      );
                    setTarget('');
                    setDrag('');
                  }}
                  onLostPointerCapture={() => {
                    setDrag('');
                    setTarget('');
                  }}
                >
                  <GripVertical size={18} />
                </button>
                <span className={styles.name}>
                  {label(group)}
                  <small>
                    {group.title || t('قسم تلقائي · Automatic section')} ·{' '}
                    {dishes === null
                      ? t('تلقائي · Default')
                      : t('يدوي · Manual') + ' (' + dishes.length + ')'}
                  </small>
                </span>
                <button
                  type="button"
                  disabled={!index}
                  aria-label={t('أعلى · Up') + ' ' + label(group)}
                  onClick={() => move(index, index - 1)}
                >
                  <ChevronUp size={16} />
                </button>
                <button
                  type="button"
                  disabled={index === order.length - 1}
                  aria-label={t('أسفل · Down') + ' ' + label(group)}
                  onClick={() => move(index, index + 1)}
                >
                  <ChevronDown size={16} />
                </button>
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => {
                    setOpen(expanded ? '' : id);
                    setQuery('');
                  }}
                >
                  <SlidersHorizontal size={14} />
                  <AdminText ar="الأطباق" en="Dishes" />
                </button>
              </div>
              {expanded && (
                <div className={styles.edit}>
                  <div className={styles.header}>
                    <button type="button" aria-pressed={dishes === null} onClick={() => select(id, null)}>
                      <AdminText ar="تلقائي" en="Default" />
                    </button>
                    <button
                      type="button"
                      aria-pressed={dishes !== null}
                      onClick={() => select(id, dishes ?? group.items.map((i) => i.itemCode))}
                    >
                      <AdminText ar="اختيار يدوي" en="Manual selection" />
                    </button>
                    {dishes !== null && (
                      <button type="button" onClick={() => select(id, [])}>
                        <AdminText ar="إلغاء تحديد الكل" en="Clear all" />
                      </button>
                    )}
                  </div>
                  {auto && (
                    <p className="admin__hint">
                      <AdminText
                        ar="فعّل «إظهار» في بطاقة القسم. تظهر الأطباق المتاحة فقط، والاختيار لا يضيف خصماً."
                        en="Enable Show on the section card. Only available dishes appear. Picking a dish does not apply a discount."
                      />
                    </p>
                  )}
                  {dishes !== null && (
                    <>
                      <input
                        className="admin__input"
                        type="search"
                        placeholder={t('بحث باسم الطبق أو القسم · Find a dish or section')}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.preventDefault();
                        }}
                      />
                      {!dishes.length && (
                        <small>
                          <AdminText
                            ar="القسم فارغ ومخفي حتى تختار طبقاً"
                            en="This section stays hidden until you select a dish"
                          />
                        </small>
                      )}
                      <div className={styles.choices}>
                        {filtered.map((item) => (
                          <label key={item.itemCode}>
                            <input
                              type="checkbox"
                              checked={dishes.includes(item.itemCode)}
                              onChange={(e) =>
                                select(
                                  id,
                                  e.target.checked
                                    ? [...dishes, item.itemCode]
                                    : dishes.filter((code) => code !== item.itemCode),
                                  item.source.menu,
                                )
                              }
                            />
                            {label(item)}
                            <small>{label(item.source)}</small>
                          </label>
                        ))}
                        {!filtered.length && <AdminText ar="لا توجد نتائج" en="No matches" />}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
