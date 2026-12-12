'use server';

import { randomUUID } from 'node:crypto';
import { prisma } from '@/server/db/client';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '@/server/auth/current-user';
import { TenantAccessError } from '@/server/tenancy/context';
import type { ActionState } from './actions';
import { ValidationError } from './business-service';
import { duplicateRestaurant, RESTAURANT_COPY_OPTIONS } from './duplicate-restaurant';

const schema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64),
  nameAr: z.string().trim().min(1).max(200),
  nameEn: z.string().trim().max(200).optional(),
  branchName: z.string().trim().max(200).optional(),
  copyBranches: z.boolean(),
  branchIds: z.array(z.string().min(1).max(80)).max(200),
  selectedOnly: z.boolean(),
  mode: z.enum(['restaurant', 'workspace']),
  options: z.array(z.enum(RESTAURANT_COPY_OPTIONS)),
});

export async function duplicateRestaurantAction(sourceId: string, _state: ActionState, data: FormData): Promise<ActionState> {
  return copyRestaurantFrom(sourceId, undefined, data);
}

export async function duplicateLegacyBranchAction(sourceId: string, branchId: string, _state: ActionState, data: FormData): Promise<ActionState> {
  return copyRestaurantFrom(sourceId, branchId, data);
}

async function copyRestaurantFrom(sourceId: string, branchId: string | undefined, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = schema.safeParse({
    slug: data.get('slug'), nameAr: data.get('nameAr'), nameEn: data.get('nameEn'),
    branchName: data.get('branchName') ?? undefined, copyBranches: !branchId && data.get('mode') !== 'workspace' && data.get('branches') !== 'none',
    selectedOnly: data.get('branches') === 'selected', branchIds: data.getAll('branchIds'), mode: data.get('mode') ?? 'restaurant', options: data.getAll('options'),
  });
  if (!parsed.success) return { error: 'أدخل اسماً ومفتاحاً صالحين · Enter a valid name and key' };

  let id: string;
  try {
    id = (await duplicateRestaurant(user, sourceId, {
      ...parsed.data, sourceBranchId: branchId,
      selectedBranchIds: parsed.data.selectedOnly ? parsed.data.branchIds : undefined,
      options: branchId ? [...RESTAURANT_COPY_OPTIONS] : parsed.data.options,
      asBranch: parsed.data.mode === 'workspace' ? { key: parsed.data.slug } : undefined,
    })).id;
  } catch (error) {
    if (error instanceof ValidationError || error instanceof TenantAccessError) return { error: error.message };
    throw error;
  }
  revalidatePath('/admin/businesses');
  redirect(`/admin/businesses/${id}`);
}

export async function upgradeLegacyBranchAction(businessId: string, branchId: string): Promise<ActionState> {
  const user = await requireUser();
  if (user.role !== 'SUPER_ADMIN') return { error: 'هذه العملية للمسؤول · Administrator access required' };
  const location = () => prisma.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null },
    select: { nameAr: true, nameEn: true, workspaceBusinessId: true } });
  const branch = await location();
  if (!branch) return { error: 'الفرع غير موجود · Branch not found' };
  let id = branch.workspaceBusinessId;
  if (!id) {
    try {
      id = (await duplicateRestaurant(user, businessId, {
        slug: `branch-${randomUUID()}`, nameAr: branch.nameAr, nameEn: branch.nameEn ?? undefined,
        sourceBranchId: branchId, upgradeExisting: true, options: [...RESTAURANT_COPY_OPTIONS],
      })).id;
    } catch (error) {
      id = (await location())?.workspaceBusinessId ?? null;
      if (!id) {
        if (error instanceof ValidationError || error instanceof TenantAccessError) return { error: error.message };
        throw error;
      }
    }
  }
  revalidatePath('/admin', 'layout');
  redirect(`/admin/businesses/${id}`);
}
