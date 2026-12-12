'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { Prisma } from '@/generated/prisma/client';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { invalidateProfile } from '@/server/profile/cache';
import type { ActionState } from './actions';

export async function unpublishRestaurantAction(businessId: string): Promise<ActionState> {
  const user = await requireUser();
  if (user.role !== 'SUPER_ADMIN') return { error: 'هذه العملية للمسؤول · Administrator access required' };
  const publicId = await prisma.$transaction(async (tx) => {
    const business = await tx.business.findUnique({ where: { id: businessId }, select: { publicId: true } });
    if (!business) return null;
    const result = await tx.business.updateMany({ where: { id: businessId, status: 'ACTIVE' }, data: { status: 'DRAFT' } });
    if (!result.count) return null;
    await tx.auditLog.create({ data: { userId: user.id, businessId, entity: 'business', entityId: businessId,
      action: 'business.unpublished', metadata: { previous: 'ACTIVE', status: 'DRAFT' } } });
    return business.publicId;
  });
  if (!publicId) return { error: 'المطعم غير منشور · Restaurant is not published' };
  invalidateProfile(publicId);
  revalidatePath(`/m/${publicId}`, 'layout');
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'أُلغي النشر · Restaurant unpublished' };
}

export async function deleteRestaurantAction(businessId: string, _state: ActionState, data: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (user.role !== 'SUPER_ADMIN') return { error: 'هذه العملية للمسؤول · Administrator access required' };

  let publicId: string | undefined;
  try {
    const result = await prisma.$transaction(async (tx) => {
      const business = await tx.business.findUnique({ where: { id: businessId },
        select: { publicId: true, nameAr: true, status: true, _count: { select: {
          customerOrders: true, customers: true, loyaltyEntries: true, priceHistory: true,
          branches: { where: { isActive: true } },
        } } },
      });
      if (!business || business.status !== 'INACTIVE' || data.get('confirmation') !== business.nameAr) {
        return { error: 'أرشف المطعم وأدخل اسمه بالعربية · Archive the restaurant and enter its Arabic name' };
      }
      const hasChannelPriceHistory = await tx.channelPriceHistory.findFirst({
        where: { listing: { item: { businessId } } }, select: { id: true },
      });
      if (Object.values(business._count).some(Boolean) || hasChannelPriceHistory) {
        return { error: 'الحذف محظور لوجود فروع نشطة أو بيانات عملاء أو سجلات مالية أو طلبات · Active branches or protected records prevent deletion' };
      }
      if (await tx.branch.findFirst({ where: { businessId, workspaceBusinessId: { not: null } }, select: { id: true } })) {
        return { error: 'أغلق مساحات الفروع المستقلة أولًا · This restaurant still owns independent branch workspaces' };
      }
      await tx.branch.updateMany({ where: { workspaceBusinessId: businessId }, data: { isActive: false, deletedAt: new Date() } });
      await tx.branch.updateMany({ where: { businessId }, data: { independentMenuId: null } });
      await tx.business.delete({ where: { id: businessId } });
      await tx.auditLog.create({ data: { userId: user.id, entity: 'business', entityId: businessId,
        action: 'business.deleted', metadata: { publicId: business.publicId, nameAr: business.nameAr } } });
      return { publicId: business.publicId };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (result.error) return { error: result.error };
    publicId = result.publicId;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2003', 'P2034'].includes(error.code)) {
      return { error: 'تغيّرت بيانات المطعم أو توجد سجلات مرتبطة · The restaurant changed or has linked records' };
    }
    throw error;
  }
  if (publicId) invalidateProfile(publicId);
  revalidatePath('/admin', 'layout');
  redirect('/admin/businesses');
}

export async function publishRestaurantAction(businessId: string): Promise<ActionState> {
  const user = await requireUser();
  if (user.role !== 'SUPER_ADMIN') return { error: 'هذه العملية للمسؤول · Administrator access required' };
  const result = await prisma.$transaction(async (tx) => {
    const business = await tx.business.findFirst({
      where: { id: businessId, status: 'DRAFT', menus: { some: {
        status: 'ACTIVE', currentVersionId: { not: null }, independentBranch: null,
      } } },
      select: { publicId: true },
    });
    if (!business) return null;
    const changed = await tx.business.updateMany({ where: { id: businessId, status: 'DRAFT' }, data: { status: 'ACTIVE' } });
    if (!changed.count) return null;
    await tx.branch.updateMany({ where: { workspaceBusinessId: businessId, legacyMenuFallback: true }, data: { legacyMenuFallback: false } });
    await tx.auditLog.create({ data: {
      userId: user.id, businessId, entity: 'business', entityId: businessId, action: 'business.published',
    } });
    return business;
  });
  if (!result) return { error: 'انشر قائمة رئيسية أولًا أو استعد المطعم من الأرشيف · Publish a master menu first or restore the restaurant' };
  invalidateProfile(result.publicId);
  revalidatePath(`/m/${result.publicId}`, 'layout');
  revalidatePath('/admin', 'layout');
  return { ok: true, message: 'تم نشر المطعم · Restaurant published' };
}
