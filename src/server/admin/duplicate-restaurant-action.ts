'use server';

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
  mode: z.enum(['restaurant', 'workspace']),
  options: z.array(z.enum(RESTAURANT_COPY_OPTIONS)),
});

export async function duplicateRestaurantAction(sourceId: string, _state: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = schema.safeParse({
    slug: data.get('slug'), nameAr: data.get('nameAr'), nameEn: data.get('nameEn'),
    branchName: data.get('branchName') ?? undefined, copyBranches: data.get('mode') !== 'workspace' && data.has('copyBranches'), mode: data.get('mode') ?? 'restaurant', options: data.getAll('options'),
  });
  if (!parsed.success) return { error: 'أدخل اسماً ومفتاحاً صالحين · Enter a valid name and key' };

  let id: string;
  try {
    id = (await duplicateRestaurant(user, sourceId, {
      ...parsed.data, asBranch: parsed.data.mode === 'workspace' ? { key: parsed.data.slug } : undefined,
    })).id;
  } catch (error) {
    if (error instanceof ValidationError || error instanceof TenantAccessError) return { error: error.message };
    throw error;
  }
  revalidatePath('/admin/businesses');
  redirect(`/admin/businesses/${id}`);
}
