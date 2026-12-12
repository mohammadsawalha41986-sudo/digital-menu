import { RestaurantLifecycle } from './restaurant-lifecycle';
import { DuplicateRestaurantForm } from './duplicate-form';
import { duplicateRestaurantAction } from '@/server/admin/duplicate-restaurant-action';
import { isFoodBusinessType } from '@/server/admin/validation';
import Link from 'next/link';
import { requireUser } from '@/server/auth/current-user';
import { listBusinessesForUser } from '@/server/admin/business-service';
import { resolveMediaUrl } from '@/server/media/url';
import { getStorage } from '@/server/storage';

export const dynamic = 'force-dynamic';

/**
 * Businesses — the dashboard the user calls "the main page where I can see
 * every restaurant and jump into one". Rendered as a visual card grid rather
 * than a table so the operator sees each restaurant's identity (logo + brand
 * palette) at a glance; the table-of-rows pattern made every restaurant
 * look the same.
 */
export default async function BusinessesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const user = await requireUser();
  const businesses = await listBusinessesForUser(user);
  const { q, status } = await searchParams;
  const query = (typeof q === 'string' ? q : '').trim().toLowerCase();
  const visible = businesses.filter((business) => (!status || business.status === status) &&
    [business.nameAr, business.nameEn, business.slug, business.publicId].join(' ').toLowerCase().includes(query));

  const totals = {
    all: businesses.length,
    active: businesses.filter((b) => b.status === 'ACTIVE').length,
    draft: businesses.filter((b) => b.status === 'DRAFT').length,
    inactive: businesses.filter((b) => b.status === 'INACTIVE').length,
  };

  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title">Restaurants</h1>
          <p className="admin__subtitle">
            {totals.all === 0
              ? 'No restaurants yet — create your first one below.'
              : `${totals.all} ${totals.all === 1 ? 'profile' : 'profiles'} you can manage.`}
          </p>
        </div>
        <div className="admin__actions">
          <Link href="/admin/create" className="admin__button">
            + New restaurant
          </Link>
          <Link href="/admin/businesses/new" className="admin__button admin__button--secondary">
            Detailed form
          </Link>
        </div>
      </header>

      {totals.all > 0 ? (
        <section className="business-stats" aria-label="Totals">
          <StatTile label="Active" value={totals.active} tone="ok" />
          <StatTile label="Draft" value={totals.draft} tone="warn" />
          <StatTile label="Inactive" value={totals.inactive} tone="muted" />
        </section>
      ) : null}

      <form className="admin__actions" aria-label="بحث المطاعم · Search restaurants">
        <label>المطعم · Restaurant <input className="admin__input" name="q" type="search" defaultValue={query} /></label>
        <label>حالة النشر · Status <select className="admin__select" name="status" defaultValue={status ?? ''}>
          <option value="">الكل · All</option><option value="ACTIVE">منشور · Live</option>
          <option value="DRAFT">مسودة · Draft</option><option value="INACTIVE">مؤرشف · Archived</option>
        </select></label>
        <button type="submit" className="admin__button">بحث · Search</button>
      </form>
      {visible.length === 0 ? (
        <section className="admin__panel">
          <p className="admin__empty">
            لا توجد مطاعم مطابقة · No matching restaurants.
          </p>
        </section>
      ) : (
        <section className="business-grid" aria-label="Restaurants">
          {visible.map((business) => {
            const logoUrl = business.logo
              ? resolveMediaUrl(business.logo, (key) => getStorage().publicUrl(key))
              : null;
            const brand = business.brandTheme;
            const style: Record<string, string> = brand
              ? {
                  '--card-primary': brand.colorPrimary,
                  '--card-accent': brand.colorAccent,
                  '--card-background': brand.colorBackground,
                }
              : {};

            return (
              <article
                key={business.id}
                className="business-card"
                data-status={business.status.toLowerCase()}
                style={style}
              >
                <Link
                  href={`/admin/businesses/${business.id}`}
                  className="business-card__cover"
                  // The name below is the same link; this one is the picture,
                  // so it is kept out of the tab order and the reading order.
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="business-card__logo"
                      src={logoUrl}
                      alt={business.logo?.altAr ?? business.nameAr}
                    />
                  ) : (
                    <span className="business-card__logo-fallback" aria-hidden="true">
                      {(business.nameEn ?? business.nameAr).charAt(0)}
                    </span>
                  )}
                </Link>

                <div className="business-card__body">
                  <header className="business-card__head">
                    <h2 className="business-card__name">
                      <Link href={`/admin/businesses/${business.id}`}>
                        {business.nameEn ?? business.nameAr}
                      </Link>
                    </h2>
                    <StatusBadge status={business.status} />
                  </header>

                  <p className="business-card__meta">
                    {business.type.toLowerCase()} ·{' '}
                    <code>{business.publicId}</code> · {business._count.categories} أقسام
                  </p>

                  <dl className="business-card__stats">
                    <div>
                      <dt>Menus</dt>
                      <dd>{business._count.menus}</dd>
                    </div>
                    <div>
                      <dt>Items</dt>
                      <dd>{business._count.items}</dd>
                    </div>
                    <div>
                      <dt>Branches</dt>
                      <dd>{business._count.branches}</dd>
                    </div>
                  </dl>

                  {brand ? (
                    <ul className="business-card__swatches" aria-label="Brand colours">
                      <li style={{ background: brand.colorPrimary }} title="Primary" />
                      <li style={{ background: brand.colorAccent }} title="Accent" />
                      <li style={{ background: brand.colorBackground }} title="Background" />
                    </ul>
                  ) : null}

                  <footer className="business-card__actions">
                    <Link
                      href={`/admin/businesses/${business.id}`}
                      className="admin__button admin__button--small"
                    >
                      Manage
                    </Link>
                    <Link
                      href={`/admin/businesses/${business.id}/design`}
                      className="admin__button admin__button--small admin__button--secondary"
                    >
                      Design
                    </Link>
                    <Link
                      href={`/m/${business.publicId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="admin__button admin__button--small admin__button--secondary"
                    >
                      /m/{business.publicId}
                    </Link>
                    <Link href={`/admin/businesses/${business.id}/branches`}>الفروع · Branches</Link>
                    <Link href={`/admin/preview/${business.id}`}>معاينة · Preview</Link>
                    <a href={`/admin/businesses/${business.id}/qr/download?format=png`}>QR</a>
                    {user.role === 'SUPER_ADMIN' && <RestaurantLifecycle business={business} />}
                  </footer>
                  {business.workspaceForBranch && <Link href={`/admin/locations/${business.workspaceForBranch.businessId}/${business.workspaceForBranch.id}`}>
                    رابط إدارة الفرع · Branch link settings
                  </Link>}
                  {business.branches.length > 0 && <details>
                    <summary>إدارة الفروع · Branch actions ({business.branches.length})</summary>
                    <ul>{business.branches.map((branch) => <li key={branch.id}>
                      <strong>{branch.nameEn ?? branch.nameAr}</strong>
                      {' · '}{branch.isActive ? 'مفعّل · Active' : 'مغلق · Closed'}
                      <div className="admin__actions">
                        <Link href={`/admin/locations/${business.id}/${branch.id}`}>فتح وتعديل · Open and edit</Link>
                        {branch.isActive && <Link href={`/m/${business.publicId}/b/${encodeURIComponent(branch.key)}`}>الرابط العام · Public link</Link>}
                        <a href={`/admin/businesses/${business.id}/qr/download?format=png&branch=${encodeURIComponent(branch.key)}`}>تنزيل QR · Download QR</a>
                      </div>
                    </li>)}</ul>
                  </details>}

                  {user.role === 'SUPER_ADMIN' && isFoodBusinessType(business.type) ? <DuplicateRestaurantForm
                    action={duplicateRestaurantAction.bind(null, business.id)}
                    categories={business._count.categories} items={business._count.items}
                  /> : null}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}

function StatTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'ok' | 'warn' | 'muted';
}) {
  return (
    <div className="business-stats__tile" data-tone={tone}>
      <span className="business-stats__value">{value}</span>
      <span className="business-stats__label">{label}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const modifier = status.toLowerCase();
  return <span className={`admin__badge admin__badge--${modifier}`}>{status}</span>;
}
