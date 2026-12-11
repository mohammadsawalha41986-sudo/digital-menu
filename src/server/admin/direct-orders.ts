'use server';

import { isValidPhone } from '@/lib/delivery';
import { setOrderStatus } from '@/server/customers/admin';
import { ValidationError } from './business-service';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/server/db/client';
import { requireUser } from '@/server/auth/current-user';
import { requireBranchContext, TenantAccessError } from '@/server/tenancy/context';
import { parsePriceToMinor } from '@/lib/money';
import { directOrderPolicySchema } from '@/lib/direct-order';
import { workingHoursFromForm } from '@/server/business/hours';
import { Prisma } from '@/generated/prisma/client';
import { invalidateProfile } from '@/server/profile/cache';
import type { ActionState } from './actions';

async function saveBranchOrderField(businessId: string, branchId: string, userId: string, data: Prisma.BranchUpdateInput) {
  const branch = await prisma.$transaction(async (tx) => {
    const saved = await tx.branch.update({
      where: { id: branchId, businessId }, data,
      select: { business: { select: { publicId: true } } },
    });
    await tx.auditLog.create({ data: {
      businessId, userId, action: 'branch.direct_order_settings', entity: 'branch', entityId: branchId,
      metadata: { fields: Object.keys(data) },
    } });
    return saved;
  });
  const { publicId } = branch.business;
  revalidatePath(`/admin/locations/${businessId}/${branchId}`);
  revalidatePath(`/m/${publicId}`, 'layout');
  invalidateProfile(publicId);
}

export async function saveDirectOrderPolicy(businessId: string, branchId: string, _state: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await requireBranchContext(user, businessId, branchId, 'MANAGER');
    const { currency } = await prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { currency: true } });
    const freeFrom = String(form.get('freeFrom') ?? '').trim();
    const eta = String(form.get('eta') ?? '').trim();
    const parsed = directOrderPolicySchema.safeParse({
      enabled: form.has('directEnabled'), deliveryEnabled: form.has('deliveryEnabled'),
      minimumMinor: parsePriceToMinor(String(form.get('minimum') ?? '0'), currency),
      freeFromMinor: freeFrom ? (parsePriceToMinor(freeFrom, currency) ?? NaN) : null,
      etaMinutes: eta ? Number(eta) : null,
      includedTaxBps: parsePriceToMinor(String(form.get('tax') ?? '0'), 'SAR'),
      paymentMethods: form.getAll('payment'),
    });
    if (!parsed.success) return { error: 'تحقّق من المبالغ والضريبة واختر وسيلة دفع · Check amounts, tax and payment methods' };
    await saveBranchOrderField(businessId, branchId, user.id, { directOrderPolicy: parsed.data });
    return { ok: true, message: 'تم حفظ إعدادات الطلب · Direct order settings saved' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Access denied' };
    throw error;
  }
}

export async function saveBranchDeliveryHours(businessId: string, branchId: string, _state: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await requireBranchContext(user, businessId, branchId, 'MANAGER');
    const hours = workingHoursFromForm(form);
    await saveBranchOrderField(businessId, branchId, user.id, { deliveryHours: hours ? { ...hours } : Prisma.DbNull });
    return { ok: true, message: 'تم حفظ أوقات التوصيل · Delivery hours saved' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Access denied' };
    if (error instanceof Error && error.name === 'WorkingHoursValidationError') return { error: error.message };
    throw error;
  }
}

export async function updateDirectOrderStatus(businessId: string, branchId: string, orderId: string, _state: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  try {
    await setOrderStatus(user, businessId, orderId, String(form.get('status') ?? ''), branchId);
    revalidatePath(`/admin/locations/${businessId}/${branchId}`, 'layout');
    return { ok: true, message: 'تم تحديث الطلب · Order updated' };
  } catch (error) {
    if (error instanceof TenantAccessError || error instanceof ValidationError) return { error: error.message };
    throw error;
  }
}

export async function assignBranchCourier(businessId: string, branchId: string, orderId: string, _state: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const phone = String(form.get('phone') ?? '').trim();
  if (phone && !isValidPhone(phone)) return { error: 'أدخل رقمًا صالحًا · Enter a valid phone number' };
  try {
    await requireBranchContext(user, businessId, branchId, 'MANAGER');
    const assigned = await prisma.$transaction(async (tx) => {
      const branch = await tx.branch.findFirstOrThrow({ where: { id: branchId, businessId }, select: { key: true } });
      const member = await tx.branchMembership.findFirst({
        where: { branchId, userId: String(form.get('courier') ?? ''), user: { isActive: true } },
        select: { user: { select: { name: true } } },
      });
      if (!member) return false;
      const changes = await tx.customerOrder.updateMany({
        where: { id: orderId, businessId, branchKey: branch.key, orderType: 'delivery',
          status: { in: ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'] } },
        data: { courierName: member.user.name, courierPhone: phone || null },
      });
      if (!changes.count) return false;
      await tx.auditLog.create({ data: {
        businessId, userId: user.id, action: 'order.courier_assigned', entity: 'customer_order', entityId: orderId,
        metadata: { branchId, courierUserId: String(form.get('courier')) },
      } });
      return true;
    });
    if (!assigned) return { error: 'يجب اختيار عضو نشط في الفرع وطلب توصيل مؤكد · Select an active branch member and a confirmed delivery' };
    revalidatePath(`/admin/locations/${businessId}/${branchId}/orders`);
    return { ok: true, message: 'تم تعيين المندوب · Courier assigned' };
  } catch (error) {
    if (error instanceof TenantAccessError) return { error: 'Access denied' };
    throw error;
  }
}
