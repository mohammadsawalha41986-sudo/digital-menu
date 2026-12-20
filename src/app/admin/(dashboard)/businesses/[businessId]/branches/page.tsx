
import { AdminLabel } from '@/app/admin/locale';

import { AdminText } from '@/app/admin/locale';
import { notFound } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { getBusinessForAdmin } from '@/server/admin/business-service';
import { TenantAccessError } from '@/server/tenancy/context';
import { createBranchAction, deleteBranchAction, updateBranchAction } from '@/server/admin/actions';
import { saveBranchDishOverrideAction } from '@/server/admin/branch-menu-actions';
import { BranchEditor } from './branch-editor';

export const dynamic = 'force-dynamic';

export default async function BranchesPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const user = await requireUser();

  const business = await getBusinessForAdmin(user, businessId).catch((error) => {
    if (error instanceof TenantAccessError) notFound();
    throw error;
  });

  const independentMenus = new Set(business.branches.flatMap(({ independentMenuId }) => independentMenuId ? [independentMenuId] : []));

  return (
    <>
      <header className="admin__header">
        <div>
          <h1 className="admin__title"><AdminText ar={"الفروع"} en={"Branches"} both={"Branches"} /></h1>
          <p className="admin__subtitle"><AdminLabel value={"Each branch has its own permanent QR at "} /><code>/m/{business.publicId}/b/&#123;key&#125;</code><AdminLabel value={". The key is part of a printed code — treat it as permanent once printed."} /></p>
        </div>
      </header>

      <BranchEditor
        businessId={business.id}
        publicId={business.publicId}
        menus={business.menus.map(({ id, titleAr, titleEn }) => ({ value: id, label: titleEn ?? titleAr }))}
        branches={business.branches.filter(({ deletedAt }) => !deletedAt).map((branch) => ({
          id: branch.id,
          key: branch.key,
          nameAr: branch.nameAr,
          nameEn: branch.nameEn,
          phone: branch.phone,
          isActive: branch.isActive,
          independentMenuId: branch.independentMenuId,
          addressAr: branch.addressAr,
          addressEn: branch.addressEn,
          whatsapp: branch.whatsapp,
          googleMapsUrl: branch.googleMapsUrl,
          sortOrder: branch.sortOrder,
          dishes: business.menus.filter(({ id }) => branch.independentMenuId ? id === branch.independentMenuId : !independentMenus.has(id))
            .flatMap(({ categories }) => categories.flatMap(({ items }) => items.map(({ id, itemCode, nameAr }) => ({ value: id, previewKey:itemCode, label: `${nameAr} · ${itemCode}` })))),
          saveOverride: saveBranchDishOverrideAction.bind(null, businessId, branch.id),
          save: updateBranchAction.bind(null, businessId, branch.id, business.publicId),
        }))}
        createBranch={createBranchAction.bind(null, business.id, business.publicId)}
        deleteBranch={deleteBranchAction}
      />
    </>
  );
}
