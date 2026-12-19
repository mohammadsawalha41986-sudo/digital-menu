import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessNav } from '@/server/admin/restaurant-nav';
import { TenantAccessError } from '@/server/tenancy/context';
import { getProfileForPreview } from '@/server/profile/repository';
import { CompareWorkspace } from './compare-workspace';

export const dynamic = 'force-dynamic';

export default async function ComparePage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const user = await requireUser();
  const business = await getBusinessNav(user, businessId).catch(error => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });
  const profile = await getProfileForPreview(business.id);
  if (!profile) notFound();
  return <CompareWorkspace businessId={business.id} name={business.nameAr} live={business.status === 'ACTIVE'}
    branches={profile.branches.map(branch => ({ key: branch.key, label: branch.nameAr }))}
    menus={profile.menus.map(menu => ({ key: menu.key, label: menu.titleAr }))}
    offers={profile.offers.map(offer => ({ key: offer.key, label: offer.titleAr }))}/>;
}
