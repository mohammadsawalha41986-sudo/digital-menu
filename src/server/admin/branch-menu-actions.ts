'use server';

import { Prisma } from '@/generated/prisma/client';
import { parseWorkingHours } from '@/server/business/hours';
import { readRule } from './discounts';
import { ValidationError } from './business-service';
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
      const before = await tx.branchItemOverride.findUnique({ where, select: { priceMinor: true, availability: true, discountOverride: true } });
      if (override.priceMinor === null && override.availability === null && !before?.discountOverride) {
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
    revalidatePath(`/admin/locations/${context.businessId}/${context.branchId}`, 'layout');
    revalidatePath(`/m/${branch.business.publicId}`, 'layout');
    invalidateProfile(branch.business.publicId);
    return { ok: true, message: 'تم حفظ تخصيص الفرع · Branch override saved' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied.' };
    if ((error as { code?: string })?.code === 'P2034') return { error: 'The branch price was saved concurrently. Reload and retry.' };
    throw error;
  }
}

export async function saveBranchDiscountAction(
  businessId: string, branchId: string, _state: ActionState, data: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const source = z.enum(['inherit', 'disabled', 'branch']).safeParse(data.get('source'));
  if (!source.success) return { error: 'Choose a discount source.' };
  try {
    const context = await requireBranchContext(user, businessId, branchId, 'MANAGER');
    const publicId = await prisma.$transaction(async (tx) => {
      const branch = await tx.branch.findFirstOrThrow({
        where: { id: context.branchId, businessId: context.businessId },
        select: { independentMenuId: true, workingHours: true, business: { select: { publicId: true, workingHours: true } } },
      });
      const item = await tx.menuItem.findFirst({
        where: { id: String(data.get('itemId') ?? ''), businessId: context.businessId,
          category: { menu: branch.independentMenuId ? { id: branch.independentMenuId } : { independentBranch: null } } },
        select: { id: true, itemCode: true, currency: true, priceMinor: true },
      });
      if (!item) throw new TenantAccessError();
      const identity = { branchId, itemId: item.id };
      const where = { branchId_itemId: identity };
      const previous = await tx.branchItemOverride.findUnique({ where });
      if ((previous?.updatedAt.toISOString() ?? '') !== data.get('version')) {
        throw new ValidationError('Branch pricing changed in another session. Refresh first.');
      }
      let discountOverride: Prisma.InputJsonObject | null = source.data === 'disabled' ? { enabled: false } : null;
      if (source.data === 'branch') {
        const zone = parseWorkingHours(branch.workingHours ?? branch.business.workingHours)?.timezone ?? 'Asia/Riyadh';
        const { mode, value, startsAt, endsAt } = readRule({
          itemCode: item.itemCode, enabled: true, mode: String(data.get('mode') ?? ''),
          value: String(data.get('value') ?? ''), startsAt: String(data.get('startsAt') ?? ''), endsAt: String(data.get('endsAt') ?? ''),
        }, item.currency, zone, previous?.priceMinor ?? item.priceMinor, []);
        discountOverride = { enabled: true, mode, value, startsAt: startsAt?.toISOString() ?? null, endsAt: endsAt?.toISOString() ?? null };
      }
      if (discountOverride || previous?.priceMinor != null || previous?.availability) {
        const stored = discountOverride ?? Prisma.DbNull;
        await tx.branchItemOverride.upsert({
          where, create: { ...identity, discountOverride: stored }, update: { discountOverride: stored },
        });
      } else await tx.branchItemOverride.deleteMany({ where: identity });
      await tx.auditLog.create({ data: {
        action: 'branch.discount_updated', entity: 'menu_item', entityId: item.id, businessId, userId: user.id,
        metadata: { branchId, before: previous?.discountOverride ?? null, after: discountOverride },
      } });
      return branch.business.publicId;
    }, { isolationLevel: 'Serializable' });
    invalidateProfile(publicId);
    revalidatePath(`/m/${publicId}`, 'layout');
    revalidatePath(`/admin/locations/${businessId}/${branchId}`, 'layout');
    return { ok: true, message: 'تم حفظ عرض الفرع · Branch discount saved' };
  } catch (error) {
    if (error instanceof ValidationError) return { error: error.message };
    if (error instanceof TenantAccessError) return { error: 'Not found or access denied.' };
    if ((error as { code?: string })?.code === 'P2034' || (error as { code?: string })?.code === 'P2002') {
      return { error: 'The branch pricing changed concurrently. Refresh and try again.' };
    }
    throw error;
  }
}
