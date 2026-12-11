'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { requireUser } from '@/server/auth/current-user';
import { requireBranchContext, requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import { WORKSPACE_COOKIE } from './workspace-selection';
import type { ActionState } from './actions';

export async function selectWorkspaceAction(_: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  const businessId = String(data.get('businessId') ?? '');
  const branchId = String(data.get('branchId') ?? '');
  try {
    if (branchId) await requireBranchContext(user, businessId, branchId);
    else await requireTenantContext(user, businessId);
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'هذا النطاق غير متاح · Workspace unavailable' };
    throw error;
  }
  (await cookies()).set(WORKSPACE_COOKIE, `${businessId}:${branchId}`, {
    path: '/admin', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && process.env.PUBLIC_URL?.startsWith('https:'),
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect(branchId
    ? `/admin/locations/${encodeURIComponent(businessId)}/${encodeURIComponent(branchId)}`
    : `/admin/businesses/${encodeURIComponent(businessId)}`);
}
