import { cookies } from 'next/headers';
import { prisma } from '@/server/db/client';
import type { AuthenticatedUser } from '@/server/tenancy/context';

export const WORKSPACE_COOKIE = 'menu-admin-workspace';

export async function getWorkspaceSelection(user: AuthenticatedUser) {
  const membership = { some: { userId: user.id } };
  const superAdmin = user.role === 'SUPER_ADMIN';
  const [businesses, jar] = await Promise.all([
    prisma.business.findMany({
      where: superAdmin ? {} : { OR: [{ memberships: membership }, { branches: { some: { memberships: membership, deletedAt: null } } }] },
      select: {
        id: true, nameAr: true, nameEn: true, type: true,
        memberships: { where: { userId: user.id }, select: { role: true } },
        branches: {
          where: { deletedAt: null, ...(superAdmin ? {} : { OR: [{ memberships: membership }, { business: { memberships: membership } }] }) },
          select: { id: true, nameAr: true, nameEn: true, workspaceBusinessId: true },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        },
      },
      orderBy: [{ nameAr: 'asc' }, { id: 'asc' }],
    }),
    cookies(),
  ]);
  const options = businesses.map(({ id, nameAr, nameEn, type, memberships, branches }) => ({
    id, label: nameEn ?? nameAr, nameAr, type, master: superAdmin || memberships.length > 0,
    branches: branches.map((branch) => ({ id: branch.id, label: branch.nameEn ?? branch.nameAr, nameAr: branch.nameAr, workspaceBusinessId: branch.workspaceBusinessId })),
  }));
  const [businessId, branchId] = (jar.get(WORKSPACE_COOKIE)?.value ?? '').split(':');
  const business = options.find((option) => option.id === businessId);
  return { options, businessId: business?.id ?? '', branchId: business?.branches.some(({ id }) => id === branchId) ? branchId! : '' };
}
