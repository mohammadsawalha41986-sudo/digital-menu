import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db/client';
import { parsePriceToMinor } from '@/lib/money';
import { requireTenantContext, TenantAccessError, type AuthenticatedUser } from '@/server/tenancy/context';
import { FOOD_BUSINESS_TYPES } from '@/server/admin/validation';

export class LoyaltyError extends Error {}

export async function loyaltyBusiness(user: AuthenticatedUser, businessId: string) {
  const scope = await requireTenantContext(user, businessId, 'MANAGER');
  const business = await prisma.business.findFirst({
    where: { id: scope.businessId, type: { in: [...FOOD_BUSINESS_TYPES] } },
    select: { id: true, currency: true },
  });
  if (!business) throw new TenantAccessError();
  return business;
}

export async function getLoyaltyWorkspace(user: AuthenticatedUser, businessId: string, search = "") {
  const { id, currency } = await loyaltyBusiness(user, businessId);
  const [program, customers, entries] = await Promise.all([
    prisma.loyaltyProgram.findUnique({ where: { businessId: id } }),
    prisma.customer.findMany({
      where: { businessId: id, ...(search ? { OR: [{ phone: { contains: search } }, { name: { contains: search, mode: "insensitive" } }] } : {}) },
      orderBy: [{ loyaltyPoints: 'desc' }, { id: 'asc' }],
      select: { id: true, name: true, phone: true, loyaltyPoints: true, loyaltyLifetimePoints: true },
      take: 100,
    }),
    prisma.loyaltyEntry.findMany({
      where: { businessId: id }, take: 50,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, pointsDelta: true, rewardName: true, claimCode: true, claimedAt: true, note: true, createdAt: true, customer: { select: { name: true, phone: true } } },
    }),
  ]);
  return { currency, program, customers, entries };
}

export async function saveLoyaltyProgram(user: AuthenticatedUser, businessId: string, input: {
  enabled: boolean; spendStep: string; pointsPerStep: number; rewardCost: number; rewardName: string;
}) {
  const business = await loyaltyBusiness(user, businessId);
  const spendStepMinor = parsePriceToMinor(input.spendStep, business.currency);
  const rewardName = input.rewardName.trim();
  if (!spendStepMinor || spendStepMinor < 100 || spendStepMinor > 100_000_000 || !rewardName || rewardName.length > 120 ||
      !Number.isInteger(input.pointsPerStep) || input.pointsPerStep < 1 || input.pointsPerStep > 1000 ||
      !Number.isInteger(input.rewardCost) || input.rewardCost < 1 || input.rewardCost > 1_000_000) {
    throw new LoyaltyError('Enter a spend threshold of at least 100 minor units, valid point values and a reward name.');
  }

  const values = { currency: business.currency, enabled: input.enabled, spendStepMinor, pointsPerStep: input.pointsPerStep, rewardCost: input.rewardCost, rewardName };
  await prisma.$transaction([
    prisma.loyaltyProgram.upsert({
      where: { businessId: business.id },
      create: { businessId: business.id, ...values },
      update: values,
    }),
    prisma.auditLog.create({
      data: {
        businessId: business.id, userId: user.id, action: 'loyalty.program_updated',
        entity: 'loyalty_program', entityId: business.id, metadata: values,
      },
    }),
  ]);
}

/** Called only inside the transaction that marks an Asad order completed. */
export async function awardLoyaltyPoints(tx: Prisma.TransactionClient, order: {
  id: string; businessId: string; customerId: string | null; subtotalMinor: number; currency: string;
}) {
  if (!order.customerId) return;
  const program = await tx.loyaltyProgram.findUnique({ where: { businessId: order.businessId } });
  if (!program?.enabled || program.currency !== order.currency) return;
  const points = Math.floor(order.subtotalMinor / program.spendStepMinor) * program.pointsPerStep;
  if (points < 1 || points > 2_147_483_647) return;
  const changed = await tx.customer.updateMany({
    where: { id: order.customerId, businessId: order.businessId, loyaltyPoints: { lte: 2_147_483_647 - points } },
    data: { loyaltyPoints: { increment: points }, loyaltyLifetimePoints: { increment: points } },
  });
  if (changed.count !== 1) return;
  await tx.loyaltyEntry.create({
    data: { businessId: order.businessId, customerId: order.customerId, reference: `order:${order.id}`, pointsDelta: points },
  });
}

export async function redeemLoyaltyReward(user: AuthenticatedUser, businessId: string, customerId: string, redemptionId: string) {
  const business = await loyaltyBusiness(user, businessId);
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(redemptionId)) throw new LoyaltyError('Invalid redemption reference.');
  const reference = `reward:${redemptionId}`;
  const identity = { businessId_reference: { businessId: business.id, reference } };
  function accepted(entry: { customerId: string; rewardName: string | null }) {
    if (entry.customerId !== customerId || !entry.rewardName) throw new LoyaltyError('This redemption belongs to another customer.');
    return entry.rewardName;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.loyaltyEntry.findUnique({ where: identity });
      if (existing) return accepted(existing);
      const program = await tx.loyaltyProgram.findUnique({ where: { businessId: business.id } });
      if (!program?.enabled) throw new LoyaltyError('The loyalty programme is disabled.');
      const result = await tx.customer.updateMany({
        where: { id: customerId, businessId: business.id, loyaltyPoints: { gte: program.rewardCost } },
        data: { loyaltyPoints: { decrement: program.rewardCost } },
      });
      if (result.count === 0) {
        const recorded = await tx.loyaltyEntry.findUnique({ where: identity });
        if (recorded) return accepted(recorded);
        throw new LoyaltyError('The customer does not have enough points.');
      }
      const entry = await tx.loyaltyEntry.create({
        data: { businessId: business.id, customerId, reference, pointsDelta: -program.rewardCost, rewardName: program.rewardName },
      });
      await tx.auditLog.create({
        data: { action: 'loyalty.reward_redeemed', entity: 'loyalty_entry', entityId: entry.id, businessId: business.id, userId: user.id },
      });
      return program.rewardName;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const recorded = await prisma.loyaltyEntry.findUnique({ where: identity });
      if (recorded) return accepted(recorded);
    }
    throw error;
  }
}
