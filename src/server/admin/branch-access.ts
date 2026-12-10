import { prisma } from '@/server/db/client';
import { Prisma } from '@/generated/prisma/client';
import { TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';

export async function setBranchAccess(
  actor: AuthenticatedUser,
  userId: string,
  branchId: string,
  role: 'VIEWER' | 'MANAGER' | null,
) {
  if (actor.role !== 'SUPER_ADMIN') throw new TenantAccessError();

  await prisma.$transaction(async (tx) => {
    const branch = await tx.branch.findUnique({ where: { id: branchId }, select: { businessId: true } });
    const person = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!branch || person?.role !== 'STAFF') throw new TenantAccessError();

    if (role === null) {
      await tx.branchMembership.deleteMany({ where: { userId, branchId } });
    } else {
      try {
        await tx.branchMembership.upsert({
          where: { userId_branchId: { userId, branchId } },
          create: { userId, branchId, role },
          update: { role },
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
          throw new TenantAccessError();
        }
        throw error;
      }
    }
    await tx.auditLog.create({
      data: {
        businessId: branch.businessId,
        userId: actor.id,
        action: role === null ? 'membership.revoked' : 'membership.granted',
        entity: 'branch',
        entityId: branchId,
        metadata: { staffUserId: userId, role },
      },
    });
  });
}
