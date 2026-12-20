'use client';

import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';

import { startTransition, useActionState, useEffect, useState } from 'react';
import type { ActionState } from '@/server/admin/actions';
import { SECTION_STYLES, resolveSectionLayout, type SectionStyle } from '@/templates/street-food/sabah/section-layout';

const LABELS: Record<SectionStyle, { ar: string; en: string; hint: string }> = {
  auto: { ar: 'تلقائي', en: 'Auto', hint: 'يملأ السطر حسب عدد الأطباق · fills the row by count' },
  grid: { ar: 'بطاقات', en: 'Cards', hint: 'صورة فوق الاسم والسعر · photo cards in a grid' },
  large: { ar: 'صور كبيرة', en: 'Large photos', hint: 'طبقان في السطر بصور كبيرة · two big photos a row' },
  list: { ar: 'قائمة', en: 'List', hint: 'صورة صغيرة بجانب الاسم · small photo beside the name' },
  carousel: { ar: 'شريط سحب', en: 'Slider', hint: 'تسحب الأطباق يميناً ويساراً · swipe sideways' },
  featured: { ar: 'طبق مميز أولاً', en: 'Featured first', hint: 'أول طبق عريض والباقي تحته · first dish wide' },
};

interface Section {
  previewKey: string; previewMenu: string;
  id: string;
  name: string;
  nameEn: string | null;
  dishes: number;
  active: boolean;
  style: SectionStyle;
  /** The role chosen for this section, '' to read it from the names. */
  role: string;
  /** The role the names give, shown when the restaurant leaves it to the names. */
  readRole: string;
}

/** What each role means for suggestions, in the restaurant's words. */
const ROLE_LABELS: { value: string; ar: string; en: string }[] = [
  { value: '', ar: 'حسب الاسم', en: 'From the name' },
  { value: 'MAIN', ar: 'رئيسي', en: 'Main dish' },
  { value: 'SIDE', ar: 'جانبي / سلطات', en: 'Side / salads' },
  { value: 'DRINK', ar: 'مشروبات', en: 'Drinks' },
  { value: 'DESSERT', ar: 'حلويات', en: 'Desserts' },
  { value: 'OTHER', ar: 'أخرى', en: 'Other' },
];

export function SectionsForm({
  sections,
  action,
}: {
  sections: Section[];
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [state, submit, isPending] = useActionState<ActionState, FormData>(action, {});
  useEffect(() => {
    if (state.ok) window.dispatchEvent(new Event('menu-saved'));
  }, [state]);
  const [styles, setStyles] = useState<Record<string, SectionStyle>>(() =>
    Object.fromEntries(sections.map((section) => [section.id, section.style])),
  );

  return (
    <form
      // Submitted by hand: an action-bound form is reset by React after
      // saving, which would show the previous layouts again.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => submit(data));
      }}
      className="admin__panel sections"
    >
      <ul className="sections__list">
        {sections.map((section) => {
          const style = styles[section.id] ?? 'auto';
          return (
            <li key={section.id} className="sections__row" data-section-row={section.id} data-preview-category={section.previewKey} data-preview-menu={section.previewMenu}>
              <div className="sections__name">
                <strong>{section.name}</strong>
                <span className="admin__hint">
                  {section.nameEn ? `${section.nameEn} · ` : ''}
                  {section.dishes} {section.dishes === 1 ? <AdminLabel value={"dish"} /> : <AdminLabel value={"dishes"} />}
                  {section.active ? '' : ' · مخفي · hidden'}
                </span>
              </div>
              <label className="sections__pick">
                <span className="admin__hint"><AdminText ar={"نوع القسم للاقتراحات"} en={"Section type for suggestions"} both={"نوع القسم للاقتراحات · Section type for suggestions"} /></span>
                <select
                  name={`role:${section.id}`}
                  defaultValue={section.role}
                  className="admin__select"
                  aria-label={`${section.name} — نوع القسم · section type`}
                >
                  {ROLE_LABELS.map((option) => (
                    <option key={option.value || 'name'} value={option.value}>
                      {option.ar} · {option.en}
                      {option.value === '' ? ` (${ROLE_LABELS.find((entry) => entry.value === section.readRole)?.en ?? section.readRole})` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="sections__show">
                <input type="checkbox" name={`show:${section.id}`} defaultChecked={section.active} /><AdminLabel value={"إظهار في المنيو · Show on menu"} /></label>
              <label className="sections__pick">
                <span className="admin__visually-hidden"><AdminText ar={"شكل العرض"} en={"Layout"} both={"شكل العرض · Layout"} /></span>
                <select
                  name={`style:${section.id}`}
                  value={style}
                  onChange={(event) =>
                    setStyles((current) => ({ ...current, [section.id]: event.target.value as SectionStyle }))
                  }
                  className="admin__select"
                  aria-label={`${section.name} — شكل العرض · layout`}
                >
                  {SECTION_STYLES.map((option) => (
                    <option key={option} value={option}>
                      {LABELS[option].ar} · {LABELS[option].en}
                    </option>
                  ))}
                </select>
                <span className="admin__hint">{LABELS[style].hint}</span>
              </label>
              <Sketch style={style} count={section.dishes} />
            </li>
          );
        })}
      </ul>

      <div className="sections__footer">
        <button type="submit" className="admin__button" disabled={isPending}>
          {isPending ? '…' : <AdminLabel value={"حفظ · Save"} />}
        </button>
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
  );
}

/**
 * A thumbnail of what the menu will draw, from the same rules the menu uses:
 * boxes stand for dishes (up to six), as they sit on a wide screen.
 */
function Sketch({ style, count }: { style: SectionStyle; count: number }) {
  const shown = Math.max(1, Math.min(count, 6));
  const layout = resolveSectionLayout(style, 'grid', shown);
  const columnsFor = (n: number) => Math.min(Math.max(n, 1), 4);

  const run = (kind: 'grid' | 'large', n: number, offset: number) => (
    <div
      className={`sections__run sections__run--${kind}`}
      style={{ gridTemplateColumns: `repeat(${kind === 'large' ? Math.min(n, 2) : columnsFor(n)}, 1fr)` }}
    >
      {Array.from({ length: n }, (_, index) => (
        <span key={offset + index} />
      ))}
    </div>
  );

  return (
    <div className={`sections__sketch sections__sketch--${layout.kind}`} aria-hidden="true">
      {layout.kind === 'featured' ? (
        <>
          <span className="sections__wide" />
          {layout.rest ? run(layout.rest.kind, shown - 1, 1) : null}
        </>
      ) : layout.kind === 'grid' || layout.kind === 'large' ? (
        run(layout.kind, shown, 0)
      ) : (
        <div className={`sections__run sections__run--${layout.kind}`}>
          {Array.from({ length: shown }, (_, index) => (
            <span key={index} />
          ))}
        </div>
      )}
    </div>
  );
}
