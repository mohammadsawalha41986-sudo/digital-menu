
import { AdminLabel, AdminAttributes } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { requireUser } from '@/server/auth/current-user';
import { MAX_PAIRINGS, NEW_TAG, getBusinessForAdmin } from '@/server/admin/business-service';
import { TenantAccessError } from '@/server/tenancy/context';
import { setAutoUpsellAction, setUpsellAction } from '@/server/admin/actions';
import { effectiveRole, suggestionsFor, type SuggestionCandidate } from '@/lib/upsell';
import { UpsellRow } from './upsell-row';
import { AutoUpsellSwitch } from './auto-upsell-switch';

export const dynamic = 'force-dynamic';

/**
 * Upsell, set by the restaurant: for each dish, the dishes offered with it
 * ("complete your meal" — broasted with a Pepsi), and which dishes are new.
 * The menu shows both to the customer: suggestions in the dish sheet and the
 * cart, and a "new" badge on the card.
 */
export default async function UpsellPage({ params, searchParams }: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { businessId } = await params;
  const query = await searchParams;
  const user = await requireUser();

  const business = await getBusinessForAdmin(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const categories = business.menus.flatMap((menu) =>
    menu.categories.map((category) => ({
      key: `${menu.key}:${category.key}`,
      name: category.nameAr,
      menuKey: menu.key,
      menuName: menu.titleAr,
      items: category.items.filter((item) => item.availability !== 'HIDDEN'),
    })),
  );
  const options = categories.flatMap((category) =>
    category.items.map((item) => ({ code: item.itemCode, name: business.menus.length > 1 ? `${item.nameAr} · ${category.menuName}` : item.nameAr })),
  );
  const action = setUpsellAction.bind(null, business.id, business.publicId);

  // Each rendered row contains MAX_PAIRINGS full catalog selectors. Bound the
  // number of hydrated forms on large restaurants (especially duplicated menus).
  const term = typeof query.q === 'string' ? query.q.trim().slice(0, 160) : '';
  const menuFilter = typeof query.menu === 'string' && business.menus.some((menu) => menu.key === query.menu)
    ? query.menu : '';
  const needle = term.toLocaleLowerCase();
  const matches = categories.filter((category) => !menuFilter || category.menuKey === menuFilter)
    .flatMap((category) => category.items.filter((item) =>
      !needle || [item.nameAr, item.nameEn, item.itemCode, category.name].some((value) =>
        value?.toLocaleLowerCase().includes(needle)),
    ).map((item) => ({ category, item })));
  const pageSize = 12;
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const rawPage = typeof query.page === 'string' && /^\d+$/.test(query.page) ? Number(query.page) : 1;
  const page = Math.max(1, Math.min(pageCount, rawPage));
  const visibleRows = matches.slice((page - 1) * pageSize, page * pageSize);
  const visibleCategories = categories.map((category) => ({
    ...category,
    items: visibleRows.filter((row) => row.category.key === category.key).map((row) => row.item),
  })).filter((category) => category.items.length > 0);
  const pageHref = (nextPage: number) => {
    const values = new URLSearchParams({ page: String(nextPage) });
    if (term) values.set('q', term);
    if (menuFilter) values.set('menu', menuFilter);
    return `/admin/businesses/${business.id}/upsell?${values.toString()}`;
  };

  // What the menu suggests for each dish with no picks of its own, as the
  // customer's menu will work it out (src/lib/upsell.ts).
  const candidates: (SuggestionCandidate & { name: string })[] = business.menus.flatMap((menu) =>
    menu.categories.flatMap((category) => {
      const role = effectiveRole(category.role, category.key, category.nameAr, category.nameEn);
      return category.items
        .filter((item) => item.availability !== 'HIDDEN')
        .map((item) => ({
          id: item.itemCode,
          name: item.nameAr,
          role,
          featured: item.isFeatured,
          order: 0,
          orderable: item.availability !== 'UNAVAILABLE' && item.priceMinor !== null,
        }));
    }),
  );
  candidates.forEach((candidate, index) => {
    candidate.order = index;
  });
  const nameOf = new Map(candidates.map((candidate) => [candidate.id, candidate.name]));
  const autoFor = (code: string) => {
    const dish = candidates.find((candidate) => candidate.id === code);
    if (!dish) return [];
    return suggestionsFor(dish, candidates).map((id) => nameOf.get(id) ?? id);
  };

  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"اقتراحات البيع"} en={"Upsell"} both={"اقتراحات البيع · Upsell"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"Choose up to "} />{MAX_PAIRINGS}<AdminLabel value={" dishes to suggest with each dish, and mark what is new. The menu suggests them when a customer opens a dish and in the cart."} /></p>
          <p className="admin__hint"><AdminLabel value={"بدون اختيارات يقترح المنيو تلقائياً حسب نوع القسم: الرئيسي يقترح مشروباً وجانبياً وحلى، والجانبي يقترح مشروباً وحلى. · With no picks, the menu suggests by section type: a main suggests a drink, a side and a dessert."} /></p>
        </div>
      </header>

      <AutoUpsellSwitch
        enabled={business.autoUpsell}
        action={setAutoUpsellAction.bind(null, business.id, business.publicId)}
      />

      <section className="admin__panel">
        <AdminAttributes><form method="get" className="admin__actions" aria-label="Filter suggestions">
          <label><AdminLabel value={"بحث الأصناف · Search dishes"} /><input type="search" className="admin__input" name="q" defaultValue={term} maxLength={160} />
          </label>
          <label><AdminLabel value={"المنيو · Menu"} /><select className="admin__select" name="menu" defaultValue={menuFilter}>
              <option value=""><AdminText ar={"الكل"} en={"All"} both={"الكل · All"} /></option>
              {business.menus.map((menu) => <option key={menu.key} value={menu.key}>{menu.titleAr}</option>)}
            </select>
          </label>
          <button className="admin__button" type="submit"><AdminText ar={"بحث"} en={"Search"} both={"بحث · Search"} /></button>
          <Link className="admin__button admin__button--secondary" href={`/admin/businesses/${business.id}/upsell`}><AdminText ar={"مسح"} en={"Clear"} both={"مسح · Clear"} /></Link>
        </form></AdminAttributes>
        <p className="admin__hint" data-upsell-result-count={matches.length}>{matches.length}<AdminLabel value={" أصناف · Dishes"} /></p>
      </section>
      {options.length === 0 ? (
        <section className="admin__panel">
          <p className="admin__empty"><AdminLabel value={"Add dishes to the menu first."} /></p>
        </section>
      ) : (
        visibleCategories.length === 0 ? (
          <section className="admin__panel"><p className="admin__empty"><AdminText ar={"لا توجد نتائج"} en={"No matching dishes"} both={"لا توجد نتائج · No matching dishes"} /></p></section>
        ) : visibleCategories.map((category) => (
            <section key={category.key} className="admin__panel">
              <h2 className="admin__panel-title">{category.name}{business.menus.length > 1 ? ` · ${category.menuName}` : ''}</h2>
              <ul className="upsell">
                {category.items.map((item) => (
                  <UpsellRow
                    key={item.itemCode}
                    code={item.itemCode}
                    name={item.nameAr}
                    pairsWith={item.pairsWith}
                    automaticLinks={item.pairsAuto}
                    isNew={item.tags.includes(NEW_TAG)}
                    options={options.filter((option) => option.code !== item.itemCode)}
                    max={MAX_PAIRINGS}
                    action={action}
                    automatic={business.autoUpsell && item.pairsWith.length === 0 ? autoFor(item.itemCode) : []}
                  />
                ))}
              </ul>
            </section>
          ))
      )}
      {pageCount > 1 ? (
        <AdminAttributes><nav className="admin__actions" aria-label="Suggestion pages">
          {page > 1 ? <Link className="admin__button admin__button--secondary" href={pageHref(page - 1)}><AdminText ar={"السابق"} en={"Previous"} both={"السابق · Previous"} /></Link> : null}
          <span aria-current="page">{page} / {pageCount}</span>
          {page < pageCount ? <Link className="admin__button admin__button--secondary" href={pageHref(page + 1)}><AdminText ar={"التالي"} en={"Next"} both={"التالي · Next"} /></Link> : null}
        </nav></AdminAttributes>
      ) : null}
    </>
  );
}
