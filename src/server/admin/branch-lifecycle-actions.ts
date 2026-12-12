'use server';

import { Prisma } from '@/generated/prisma/client';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/current-user';
import { prisma } from '@/server/db/client';
import { invalidateProfile } from '@/server/profile/cache';
import { requireTenantContext, TenantAccessError } from '@/server/tenancy/context';
import type { ActionState } from './actions';
import { ValidationError } from './business-service';
import { duplicateMenu } from './structure-service';
import { branchSchema } from './validation';

export async function copyBranchAction(
  businessId: string, branchId: string, convert: boolean, _state: ActionState, data: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  try {
    await requireTenantContext(user, businessId, 'MANAGER');
    const branch = await prisma.branch.findFirst({
      where: { businessId, id: branchId, deletedAt: null },
      include: { business: { select: { publicId: true } } },
    });
    if (!branch) return { error: 'الفرع غير موجود · Branch not found' };
    const sourceMenuId = branch.independentMenuId ?? (await prisma.menu.findFirst({
      where: { businessId, independentBranch: null, status: 'ACTIVE', currentVersionId: { not: null } },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], select: { id: true },
    }))?.id;
    if (!sourceMenuId) return { error: 'انشر المنيو الرئيسي أولاً · Publish the master menu first' };

    const parsed = branchSchema.safeParse({ ...branch, key: data.get('key'), nameAr: data.get('nameAr'), nameEn: data.get('nameEn'),
      addressAr: branch.addressAr ?? '', addressEn: branch.addressEn ?? '', phone: branch.phone ?? '',
      whatsapp: branch.whatsapp ?? '', googleMapsUrl: branch.googleMapsUrl ?? '', isActive: false });
    if (convert ? data.get('confirmation') !== branch.nameAr : !parsed.success) {
      return { error: 'تحقق من الاسم ومفتاح الفرع · Check the branch name and key' };
    }
    await duplicateMenu(user, businessId, sourceMenuId, convert ? undefined : parsed.data, undefined, { id: branchId, convert });
    invalidateProfile(branch.business.publicId);
    revalidatePath(`/m/${branch.business.publicId}`, 'layout');
    revalidatePath('/admin', 'layout');
    return { ok: true, message: 'تم حفظ المنيو المستقل كمسودة · Independent menu saved as a draft' };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { error: 'تعارضت عملية النسخ مع حفظ آخر. حدّث الصفحة وتحقق من الفروع · Reload and check branches before retrying' };
    }
    if (error instanceof TenantAccessError || error instanceof ValidationError) return { error: error.message };
    throw error;
  }
}
