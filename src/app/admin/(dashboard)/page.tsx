
import { AdminAttributes } from '@/app/admin/locale';

import { AdminText, AdminLabel } from '@/app/admin/locale';
import Link from 'next/link';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { listBusinessesForUser } from '@/server/admin/business-service';
import { getAttention } from '@/server/quality/attention';
import { RestaurantWorkspaces } from './restaurant-workspaces';
import { liveOfferWhere } from '@/server/offers/scheduling';
import { resolveMediaUrl } from '@/server/media/url';
import { getStorage } from '@/server/storage';
import { InstallSabahButton } from './install-sabah-button';

/**
 * Dashboard home (master spec §19).
 *
 * Every number on this page is a live `count` against the database, scoped to
 * what the acting user may see. None is hard-coded and none is estimated — a
 * dashboard that invents figures is worse than one showing a small true number,
 * because staff quote these to clients.
 */

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await requireUser();
  const businesses = await listBusinessesForUser(user);

  const visibleIds = businesses.map((business) => business.id);

  const [
    attention,
    activeProfiles,
    branches,
    menus,
    items,
    profileViews,
    qrScans,
    recentAudits,
    sabahExists,
    activeOffers,
    covers,
  ] = await Promise.all([
    getAttention(user),
    prisma.business.count({ where: { id: { in: visibleIds }, status: 'ACTIVE' } }),
    prisma.branch.count({ where: { businessId: { in: visibleIds } } }),
    prisma.menu.count({ where: { businessId: { in: visibleIds }, status: 'ACTIVE' } }),
    prisma.menuItem.count({ where: { businessId: { in: visibleIds } } }),
    prisma.analyticsEvent.count({
      where: {
        businessId: { in: visibleIds },
        eventType: { in: ['profile_view', 'branch_view'] },
      },
    }),
    prisma.analyticsEvent.count({
      where: { businessId: { in: visibleIds }, eventType: 'qr_scan' },
    }),
    prisma.auditLog.findMany({
      where: { businessId: { in: visibleIds } },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        action: true,
        entity: true,
        createdAt: true,
        business: { select: { nameEn: true, nameAr: true, id: true } },
        user: { select: { name: true } },
      },
    }),
    prisma.business.findUnique({ where: { publicId: 'SBH001' }, select: { id: true } }),
    prisma.offer.count({ where: { businessId: { in: visibleIds }, ...liveOfferWhere() } }),
    prisma.business.findMany({
      where: { id: { in: visibleIds } },
      select: { id: true, heroBanners: {
        where: { isVisible: true, AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: new Date() } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] }] },
        orderBy: { sortOrder: 'asc' }, take: 1,
        select: { media: { select: { storageKey: true, sourceUrl: true } } },
      } },
    }),
    ]);

  const imageUrl = (media: { storageKey: string; sourceUrl: string | null } | null | undefined) =>
    media ? resolveMediaUrl(media, key => getStorage().publicUrl(key)) : null;
  const coverById = new Map(covers.map(row => [row.id, imageUrl(row.heroBanners[0]?.media)]));
  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"NORIVA HQ · لوحة التحكم"} en={"NORIVA HQ · Dashboard"} both={"NORIVA HQ · Dashboard"} /></h1>
          <p className="admin__subtitle" ><AdminText ar="إدارة جميع مطاعمك ومنيوهاتك من مكان واحد" en="Manage all restaurants and menus in one place" both="إدارة جميع مطاعمك ومنيوهاتك من مكان واحد" /></p>
        </div>
        <div className="admin__actions">
          <Link href="/admin/create" className="admin__button">
            <AdminLabel value="Create digital menu" />
          </Link>
          <Link href="/admin/businesses/new" className="admin__button admin__button--secondary">
            <AdminLabel value="Detailed form" />
          </Link>
        </div>
      </header>

      <AdminAttributes><section className="admin__cards" aria-label="Overview">
        <Metric label="Restaurants" value={businesses.length} />
        <Metric label="Active profiles" value={activeProfiles} />
        <Metric label="Branches" value={branches} />
        <Metric label="Published menus" value={menus} />
        <Metric label="Items" value={items} />
        <Metric label="Profile views" value={profileViews} />
        <Metric label="Active offers · العروض النشطة" value={activeOffers} />
        <Metric label="QR scans" value={qrScans} />
      </section></AdminAttributes>

      {/* Needs attention comes before the totals: §144 asks the dashboard to
          answer "what needs my attention?" first, and a row of healthy-looking
          counts above the problems buries them. */}
      <section className="admin__panel" aria-labelledby="attention-heading">
        <h2 className="admin__panel-title" id="attention-heading">
          <AdminLabel value="Needs attention" />
        </h2>

        {attention.length === 0 ? (
          <p className="admin__message admin__message--ok" role="status"><AdminLabel value={"Nothing outstanding across "} />{businesses.length}<AdminLabel value={" business"} />{businesses.length === 1 ? '' : 'es'}.
          </p>
        ) : (
          <ul className="admin__findings">
            {attention.map((item) => (
              <li key={item.code} data-attention={item.code} data-severity={item.severity}>
                <span className="admin__finding-area">
                  {item.severity === 'ERROR'
                    ? <AdminLabel value={"Must fix"} />
                    : item.severity === 'WARNING'
                      ? <AdminLabel value={"Review"} />
                      : <AdminLabel value={"Note"} />}
                </span>
                <span className="admin__finding-message">
                  {item.label}
                  {item.businesses.length > 0 ? (
                    <span className="admin__hint">
                      {' '}
                      —{' '}
                      {item.businesses.map((business, index) => (
                        <span key={business.id}>
                          {index > 0 ? ', ' : ''}
                          <Link href={`/admin/businesses/${business.id}/health`}>
                            {business.name}
                          </Link>
                        </span>
                      ))}
                      {item.count > item.businesses.length ? ' …' : ''}
                    </span>
                  ) : null}
                </span>
                {item.href ? (
                  <Link href={item.href} className="admin__button admin__button--secondary">
                    <AdminLabel value="Open" />
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {user.role === 'SUPER_ADMIN' ? (
        <InstallSabahButton installed={Boolean(sabahExists)} />
      ) : null}

      <RestaurantWorkspaces cards={businesses.map(business => ({
        id: business.id, nameAr: business.nameAr, nameEn: business.nameEn, status: business.status,
        color: business.brandTheme?.colorPrimary ?? '#10233d',
        cover: coverById.get(business.id) ?? null, logo: imageUrl(business.logo),
        menus: business._count.menus, items: business._count.items,
        branches: business.branches.filter(branch => branch.isActive && !branch.deletedAt).length,
      }))} />

      <section className="admin__panel">
        <h2 className="admin__panel-title"><AdminLabel value="Recent activity" /></h2>
        {recentAudits.length === 0 ? (
          <p className="admin__empty"><AdminLabel value="No recorded changes yet." /></p>
        ) : (
          <div className="admin__table-scroll">
            <table className="admin__table">
              <thead>
                <tr>
                  <th scope="col"><AdminLabel value="When" /></th>
                  <th scope="col"><AdminLabel value="Business" /></th>
                  <th scope="col"><AdminLabel value="Action" /></th>
                  <th scope="col"><AdminLabel value="By" /></th>
                </tr>
              </thead>
              <tbody>
                {recentAudits.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.createdAt.toISOString().slice(0, 16).replace('T', ' ')}</td>
                    <td>
                      {entry.business ? (
                        <Link href={`/admin/businesses/${entry.business.id}`}>
                          {entry.business.nameEn ?? entry.business.nameAr}
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{entry.action}</td>
                    <td>{entry.user?.name ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>


    </>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="admin__card">
      <span className="admin__metric">{value}</span>
      <span className="admin__metric-label"><AdminLabel value={label} /></span>
    </div>
  );
}
