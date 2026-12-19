
import { AdminLabel, AdminText } from '@/app/admin/locale';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessForAdmin } from '@/server/admin/business-service';
import { isFoodBusinessType } from '@/server/admin/validation';
import { TenantAccessError } from '@/server/tenancy/context';
import { BuildRail } from './rail';
import { RestaurantNav } from '../../restaurant-nav';

export const dynamic = 'force-dynamic';

/**
 * The frame every build step shares: identity at the top, the step rail on the
 * inline start, the step's own screen in the middle, and (on each step page)
 * the live preview at the inline end.
 *
 * The rail is a list of links rather than a locked sequence — the spec asks
 * that any earlier step be reachable, and in practice owners jump back to the
 * logo or the style constantly.
 */
export default async function BuildLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const user = await requireUser();

  const business = await getBusinessForAdmin(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  return (
    <>
    <RestaurantNav
      businessId={business.id}
      name={business.nameEn ?? business.nameAr}
        nameAr={business.nameAr}
      live={business.status === 'ACTIVE'}
      asad={isFoodBusinessType(business.type)}
    />
    <div className="build">
      <header className="build__header">
        <div>
          <p className="build__eyebrow">{business.status === 'ACTIVE' ? <AdminLabel value={"Published"} /> : <AdminLabel value={"Draft"} />}</p>
          <h1 className="build__title build__title--compact">
            <AdminText ar={business.nameAr} en={business.nameEn ?? business.nameAr} />
          </h1>
        </div>

        <div className="build__header-actions">
          {business.status === 'ACTIVE' ? (
            <Link
              href={`/m/${business.publicId}`}
              target="_blank"
              rel="noreferrer"
              className="admin__button"
            ><AdminLabel value={"View live menu"} /></Link>
          ) : null}
        </div>
      </header>

      <div className="build__body">
        <BuildRail businessId={business.id} />
        {children}
      </div>
    </div>
    </>
  );
}
