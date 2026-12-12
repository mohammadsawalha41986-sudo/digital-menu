'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/server/db/client';
import { requireUser } from '@/server/auth/current-user';
import { requireBranchContext, requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import { WORKSPACE_COOKIE } from './workspace-selection';
import type { ActionState } from './actions';

export async function selectWorkspaceAction(_: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  const businessId = String(data.get('businessId') ?? '');
  const branchId = String(data.get('branchId') ?? '');
  let workspaceBusinessId: string | null = null;
  try {
    if (branchId) {
      await requireBranchContext(user, businessId, branchId);
      const branch = await prisma.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null },
        select: { workspaceBusinessId: true },
      });
      if (!branch) throw new TenantAccessError();
      workspaceBusinessId = branch.workspaceBusinessId;
      if (workspaceBusinessId) await requireTenantContext(user, workspaceBusinessId);
    } else await requireTenantContext(user, businessId);
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'هذا النطاق غير متاح · Workspace unavailable' };
    throw error;
  }
  (await cookies()).set(WORKSPACE_COOKIE, `${businessId}:${branchId}`, {
    path: '/admin', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.PUBLIC_URL?.startsWith('https:'),
    maxAge: 60 * 60 * 24 * 30,
  });
  if (workspaceBusinessId) redirect(`/admin/businesses/${encodeURIComponent(workspaceBusinessId)}`);
  redirect(branchId
    ? `/admin/locations/${encodeURIComponent(businessId)}/${encodeURIComponent(branchId)}`
    : `/admin/businesses/${encodeURIComponent(businessId)}`);
}
