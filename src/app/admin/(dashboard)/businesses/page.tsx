
import { AdminAttributes } from '@/app/admin/locale';

import { AdminLabel, AdminText } from '@/app/admin/locale';
import { CopyPublicLink } from './copy-public-link';
import { restoreBranchAction, setBranchPublicationAction } from '@/server/admin/branch-lifecycle-actions';
import { ActionButton } from '../components';
import { deleteBranchAction } from '@/server/admin/actions';
import { RestaurantLifecycle } from './restaurant-lifecycle';
import { DuplicateRestaurantForm } from './duplicate-form';
import { duplicateLegacyBranchAction, duplicateRestaurantAction, upgradeLegacyBranchAction } from '@/server/admin/duplicate-restaurant-action';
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
export default async function BusinessesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; branchStatus?: string }> }) {
  const user = await requireUser();
  const businesses = await listBusinessesForUser(user);
  const { q, status, branchStatus } = await searchParams;
  const query = (typeof q === 'string' ? q : '').trim().toLowerCase();
  const visible = businesses.filter((business) => (!status || business.status === status) &&
    [business.nameAr, business.nameEn, business.slug, business.publicId, ...business.branches.flatMap(({ key, nameAr, nameEn }) => [key, nameAr, nameEn])].join(' ').toLowerCase().includes(query));

  const branchMatches = (branch: { isActive: boolean; deletedAt: Date | null }) => !branchStatus ||
    (branch.deletedAt ? 'archived' : branch.isActive ? 'active' : 'closed') === branchStatus;
  const filteredBusinesses = branchStatus ? visible.filter(({ branches }) => branches.some(branchMatches)) : visible;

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
          <h1 className="admin__title"><AdminLabel value={"Restaurants"} /></h1>
          <p className="admin__subtitle">
            {totals.all === 0
              ? <AdminLabel value={"No restaurants yet — create your first one below."} />
              : `${totals.all} ${totals.all === 1 ? 'profile' : 'profiles'} you can manage.`}
          </p>
        </div>
        <div className="admin__actions">
          <Link href="/admin/create" className="admin__button"><AdminLabel value={"+ New restaurant"} /></Link>
          <Link href="/admin/businesses/new" className="admin__button admin__button--secondary"><AdminLabel value={"Detailed form"} /></Link>
        </div>
      </header>

      {totals.all > 0 ? (
        <AdminAttributes><section className="business-stats" aria-label="Totals">
          <StatTile label="Active" value={totals.active} tone="ok" />
          <StatTile label="Draft" value={totals.draft} tone="warn" />
          <StatTile label="Inactive" value={totals.inactive} tone="muted" />
        </section></AdminAttributes>
      ) : null}

      <AdminAttributes><form className="admin__actions" aria-label="بحث المطاعم · Search restaurants">
        <label><AdminLabel value={"المطعم · Restaurant "} /><input className="admin__input" name="q" type="search" defaultValue={query} /></label>
        <label><AdminLabel value={"حالة النشر · Status "} /><select className="admin__select" name="status" defaultValue={status ?? ''}>
          <option value=""><AdminText ar={"الكل"} en={"All"} both={"الكل · All"} /></option><option value="ACTIVE"><AdminText ar={"منشور"} en={"Live"} both={"منشور · Live"} /></option>
          <option value="DRAFT"><AdminText ar={"مسودة"} en={"Draft"} both={"مسودة · Draft"} /></option><option value="INACTIVE"><AdminText ar={"مؤرشف"} en={"Archived"} both={"مؤرشف · Archived"} /></option>
        </select></label>
        <label><AdminLabel value={"حالة الفرع · Branch status "} /><select className="admin__select" name="branchStatus" defaultValue={branchStatus ?? ''}>
          <option value=""><AdminText ar={"الكل"} en={"All"} both={"الكل · All"} /></option><option value="active"><AdminText ar={"مفعّل"} en={"Active"} both={"مفعّل · Active"} /></option>
          <option value="closed"><AdminText ar={"مغلق"} en={"Closed"} both={"مغلق · Closed"} /></option><option value="archived"><AdminText ar={"مؤرشف"} en={"Archived"} both={"مؤرشف · Archived"} /></option>
        </select></label>
        <button type="submit" className="admin__button"><AdminText ar={"بحث"} en={"Search"} both={"بحث · Search"} /></button>
      </form></AdminAttributes>
      {filteredBusinesses.length === 0 ? (
        <section className="admin__panel">
          <p className="admin__empty"><AdminText ar={"لا توجد مطاعم مطابقة"} en={"No matching restaurants."} both={"لا توجد مطاعم مطابقة · No matching restaurants."} /></p>
        </section>
      ) : (
        <AdminAttributes><section className="business-grid" aria-label="Restaurants">
          {filteredBusinesses.map((business) => {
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
                    <code>{business.publicId}</code> · {business._count.categories}<AdminLabel value={" أقسام"} /></p>

                  <dl className="business-card__stats">
                    <div>
                      <dt><AdminLabel value={"Menus"} /></dt>
                      <dd>{business._count.menus}</dd>
                    </div>
                    <div>
                      <dt><AdminLabel value={"Items"} /></dt>
                      <dd>{business._count.items}</dd>
                    </div>
                    <div>
                      <dt><AdminLabel value={"Branches"} /></dt>
                      <dd>{business._count.branches}</dd>
                    </div>
                  </dl>

                  {brand ? (
                    <AdminAttributes><ul className="business-card__swatches" aria-label="Brand colours">
                      <AdminAttributes><li style={{ background: brand.colorPrimary }} title="Primary" /></AdminAttributes>
                      <AdminAttributes><li style={{ background: brand.colorAccent }} title="Accent" /></AdminAttributes>
                      <AdminAttributes><li style={{ background: brand.colorBackground }} title="Background" /></AdminAttributes>
                    </ul></AdminAttributes>
                  ) : null}

                  <footer className="business-card__actions">
                    <Link
                      href={`/admin/businesses/${business.id}`}
                      className="admin__button admin__button--small"
                    ><AdminLabel value={"Manage"} /></Link>
                    <Link
                      href={`/admin/businesses/${business.id}/design`}
                      className="admin__button admin__button--small admin__button--secondary"
                    ><AdminLabel value={"Design"} /></Link>
                    <Link
                      href={`/m/${business.publicId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="admin__button admin__button--small admin__button--secondary"
                    >
                      /m/{business.publicId}
                    </Link>
                    <Link href={`/admin/businesses/${business.id}/branches`}><AdminText ar={"الفروع"} en={"Branches"} both={"الفروع · Branches"} /></Link>
                    <Link href={`/admin/preview/${business.id}`}><AdminText ar={"معاينة"} en={"Preview"} both={"معاينة · Preview"} /></Link>
                    <CopyPublicLink path={`/m/${business.publicId}`} />
                    <a href={`/admin/businesses/${business.id}/qr/download?format=png`}>QR</a>
                    {user.role === 'SUPER_ADMIN' && <RestaurantLifecycle business={business} />}
                  </footer>
                  {business.workspaceForBranch && <Link href={`/admin/locations/${business.workspaceForBranch.businessId}/${business.workspaceForBranch.id}`}><AdminText ar={"رابط إدارة الفرع"} en={"Branch link settings"} both={"رابط إدارة الفرع · Branch link settings"} /></Link>}
                  {business.branches.length > 0 && <details>
                    <summary><AdminLabel value={"إدارة الفروع · Branch actions ("} />{business.branches.length})</summary>
                    <ul>{business.branches.filter(branchMatches).map((branch) => <li key={branch.id}>
                      <strong>{branch.nameEn ?? branch.nameAr}</strong>
                      {' · '}{branch.deletedAt ? <AdminLabel value={"مؤرشف · Archived"} /> : branch.isActive ? <AdminLabel value={"مفعّل · Active"} /> : <AdminLabel value={"مغلق · Closed"} />}
                      {branch.deletedAt && user.role === 'SUPER_ADMIN' && <ActionButton
                        action={restoreBranchAction.bind(null, business.id, branch.id)} label="استعادة الفرع · Restore branch" />}
                      {!branch.deletedAt && <><div className="admin__actions">
                        <Link href={`/admin/locations/${business.id}/${branch.id}`}><AdminText ar={"فتح وتعديل"} en={"Open and edit"} both={"فتح وتعديل · Open and edit"} /></Link>
                        {branch.isActive && <Link href={`/m/${business.publicId}/b/${encodeURIComponent(branch.key)}`}><AdminText ar={"الرابط العام"} en={"Public link"} both={"الرابط العام · Public link"} /></Link>}
                        <Link href={branch.workspaceBusinessId ? `/admin/preview/${branch.workspaceBusinessId}` : `/admin/locations/${business.id}/${branch.id}/preview`}><AdminText ar={"معاينة الفرع"} en={"Preview branch"} both={"معاينة الفرع · Preview branch"} /></Link>
                        <CopyPublicLink path={`/m/${business.publicId}/b/${encodeURIComponent(branch.key)}`} />
                        <a href={`/admin/businesses/${business.id}/qr/download?format=png&branch=${encodeURIComponent(branch.key)}`}><AdminText ar={"تنزيل QR"} en={"Download QR"} both={"تنزيل QR · Download QR"} /></a>
                      </div>
                      {user.role === 'SUPER_ADMIN' && <>
                        <ActionButton action={setBranchPublicationAction.bind(null, business.id, branch.id, !branch.isActive)}
                          label={branch.isActive ? 'إلغاء نشر الفرع · Unpublish branch' : 'نشر الفرع · Publish branch'} />
                        <DuplicateRestaurantForm
                          action={branch.workspaceBusinessId
                            ? duplicateRestaurantAction.bind(null, branch.workspaceBusinessId)
                            : duplicateLegacyBranchAction.bind(null, business.id, branch.id)}
                          categories={0} items={0} fromBranch summary="نسخ الفرع · Duplicate branch" />
                        {!branch.workspaceBusinessId && <ActionButton action={upgradeLegacyBranchAction.bind(null, business.id, branch.id)}
                          label="تحويل إلى مساحة مستقلة · Convert to independent workspace"
                          confirm="تحويل الفرع مع إبقاء المنيو الحالي متاحًا حتى نشر النسخة؟ · Keep the current menu live until the workspace is published?" />}
                        <ActionButton action={deleteBranchAction.bind(null, business.id, branch.id, business.publicId)}
                          label="حذف الفرع · Delete branch" confirm={`إغلاق رابط ${branch.nameAr} مع حفظ الطلبات؟ · Close the link and retain orders?`} />
                      </>}
                      </>}
                    </li>)}</ul>
                  </details>}

                  {user.role === 'SUPER_ADMIN' && isFoodBusinessType(business.type) ? <DuplicateRestaurantForm
                    action={duplicateRestaurantAction.bind(null, business.id)}
                    categories={business._count.categories} items={business._count.items} branches={business.branches.filter(({ deletedAt }) => !deletedAt)}
                  /> : null}
                </div>
              </article>
            );
          })}
        </section></AdminAttributes>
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
