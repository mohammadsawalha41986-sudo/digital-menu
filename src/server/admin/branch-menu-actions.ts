'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { parsePriceToMinor } from '@/lib/money';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { invalidateProfile } from '@/server/profile/cache';
import { requireBranchContext, TenantAccessError } from '@/server/tenancy/context';
import type { ActionState } from './actions';

const availabilitySchema = z.enum(['', 'AVAILABLE', 'UNAVAILABLE', 'SEASONAL', 'HIDDEN']);

export async function saveBranchDishOverrideAction(
  businessId: string, branchId: string, _state: ActionState, data: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const availability = availabilitySchema.safeParse(data.get('availability') ?? '');
  if (!availability.success) return { error: 'Choose a valid availability.' };

  try {
    const context = await requireBranchContext(user, businessId, branchId, 'EDITOR');
    const branch = await prisma.branch.findFirstOrThrow({
      where: { id: context.branchId, businessId: context.businessId },
      select: { independentMenuId: true, business: { select: { publicId: true } } },
    });
    const item = await prisma.menuItem.findFirst({
      where: {
        id: String(data.get('itemId') ?? ''), businessId: context.businessId,
        category: { menu: branch.independentMenuId ? { id: branch.independentMenuId } : { independentBranch: null } },
      },
      select: { id: true, currency: true, priceMinor: true, availability: true },
    });
    if (!item) return { error: 'Choose a dish belonging to this branch menu.' };
    const raw = String(data.get('price') ?? '').trim();
    const priceMinor = raw ? parsePriceToMinor(raw, item.currency) : null;
    if (raw && (priceMinor === null || priceMinor < 0 || priceMinor > 100_000_000)) return { error: 'Enter a valid branch price.' };
    const override = { priceMinor, availability: availability.data || null };
    const where = { branchId_itemId: { branchId: context.branchId, itemId: item.id } };

    await prisma.$transaction(async (tx) => {
      const before = await tx.branchItemOverride.findUnique({ where, select: { priceMinor: true, availability: true } });
      if (override.priceMinor === null && override.availability === null) {
        await tx.branchItemOverride.deleteMany({ where: where.branchId_itemId });
      } else {
        await tx.branchItemOverride.upsert({
          where, create: { ...where.branchId_itemId, ...override }, update: override,
        });
      }
      await tx.auditLog.create({ data: {
        businessId: context.businessId, userId: user.id, action: 'branch.item_override_updated',
        entity: 'menu_item', entityId: item.id,
        metadata: { branchId: context.branchId, before, after: override },
      } });
    }, { isolationLevel: 'Serializable' });
    revalidatePath(`/admin/businesses/${context.businessId}/branches`);
    revalidatePath(`/m/${branch.business.publicId}`, 'layout');
    invalidateProfile(branch.business.publicId);
    return { ok: true, message: 'تم حفظ تخصيص الفرع · Branch override saved' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied.' };
    if ((error as { code?: string })?.code === 'P2034') return { error: 'The branch price was saved concurrently. Reload and retry.' };
    throw error;
  }
}
