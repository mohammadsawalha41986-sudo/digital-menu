import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db/client';
import { parsePublicId } from '@/lib/public-id';
import { type AuthenticatedUser } from '@/server/tenancy/context';
import { LoyaltyError, loyaltyBusiness } from './service';

const hash = (code: string) => createHash('sha256').update(code).digest('hex');
const integer = (n: number, min = 0) => Number.isSafeInteger(n) && n >= min && n <= 1_000_000;
const validName = (s: string) => s.trim().length > 0 && s.trim().length <= 120;

export async function saveCatalogItem(user: AuthenticatedUser, businessId: string, input: {
  kind: 'reward' | 'tier'; id?: string; nameAr: string; nameEn: string; points: number; minimum: number; enabled: boolean;
}) {
  const { id } = await loyaltyBusiness(user, businessId);
  if (!validName(input.nameAr) || input.nameEn.length > 120 || !integer(input.points, input.kind === 'reward' ? 1 : 0) || !integer(input.minimum)) {
    throw new LoyaltyError('تحقق من الاسم وعدد النقاط / Check name and points.');
  }
  const names = { nameAr: input.nameAr.trim(), nameEn: input.nameEn.trim() || null };
  try {
    await prisma.$transaction(async tx => {
      if (!await tx.loyaltyProgram.findUnique({ where: { businessId: id } })) throw new LoyaltyError('احفظ إعدادات البرنامج أولاً / Save programme first.');
      if (input.kind === 'reward') {
        const data = { ...names, points: input.points, minLifetimePoints: input.minimum, enabled: input.enabled };
        if (input.id) {
          if (!(await tx.loyaltyReward.updateMany({ where: { id: input.id, businessId: id }, data })).count) throw new LoyaltyError('Reward unavailable.');
        } else await tx.loyaltyReward.create({ data: { ...data, businessId: id } });
      } else {
        const data = { ...names, threshold: input.points };
        if (input.id) {
          if (!(await tx.loyaltyTier.updateMany({ where: { id: input.id, businessId: id }, data })).count) throw new LoyaltyError('Tier unavailable.');
        } else await tx.loyaltyTier.create({ data: { ...data, businessId: id } });
      }
      await tx.auditLog.create({ data: { businessId: id, userId: user.id, action: 'loyalty.catalog_saved', entity: input.kind, entityId: input.id ?? id } });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new LoyaltyError('حد المستوى مستخدم بالفعل / Tier threshold already exists.');
    throw error;
  }
}

export async function removeTier(user: AuthenticatedUser, businessId: string, tierId: string) {
  const { id } = await loyaltyBusiness(user, businessId);
  await prisma.$transaction(async tx => {
    if (!(await tx.loyaltyTier.deleteMany({ where: { businessId: id, id: tierId } })).count) throw new LoyaltyError('Tier unavailable.');
    await tx.auditLog.create({ data: { businessId: id, userId: user.id, action: 'loyalty.tier_removed', entity: 'loyalty_tier', entityId: tierId } });
  });
}

// Staff issue this private credential only after verifying the customer's identity.
// No phone-number-only lookup; code is never stored in plaintext or sent to analytics.
export async function issueWalletCode(user: AuthenticatedUser, businessId: string, customerId: string, revoke = false) {
  const { id } = await loyaltyBusiness(user, businessId);
  const code = randomBytes(24).toString('base64url');
  await prisma.$transaction(async tx => {
    if (!(await tx.customer.updateMany({ where: { id: customerId, businessId: id }, data: { loyaltyAccessHash: revoke ? null : hash(code) } })).count) throw new LoyaltyError('Customer unavailable.');
    await tx.auditLog.create({ data: { businessId: id, userId: user.id, action: revoke ? 'loyalty.access_revoked' : 'loyalty.access_issued', entity: 'customer', entityId: customerId } });
  });
  return revoke ? null : code;
}

export async function adjustPoints(user: AuthenticatedUser, businessId: string, customerId: string, delta: number, reason: string, requestId: string) {
  const { id } = await loyaltyBusiness(user, businessId);
  if (!integer(Math.abs(delta), 1) || !validName(reason) || !/^[a-f0-9-]{36}$/i.test(requestId)) throw new LoyaltyError('Invalid adjustment.');
  const reference = 'adjust:' + requestId;
  await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "customers" WHERE id = ${customerId} AND "businessId" = ${id} FOR UPDATE`;
    const existing = await tx.loyaltyEntry.findUnique({ where: { businessId_reference: { businessId: id, reference } } });
    if (existing) {
      if (existing.customerId !== customerId || existing.pointsDelta !== delta) throw new LoyaltyError('Invalid reference.');
      return;
    }
    if (!(await tx.customer.updateMany({ where: { id: customerId, businessId: id, loyaltyPoints: { gte: Math.max(0, -delta), lte: 2_147_483_647 - Math.max(0, delta) } }, data: { loyaltyPoints: { increment: delta } } })).count) throw new LoyaltyError('Insufficient points or customer unavailable.');
    const entry = await tx.loyaltyEntry.create({ data: { businessId: id, customerId, reference, pointsDelta: delta, note: reason.trim() } });
    await tx.auditLog.create({ data: { businessId: id, userId: user.id, action: 'loyalty.points_adjusted', entity: 'loyalty_entry', entityId: entry.id } });
  });
}

export async function confirmClaim(user: AuthenticatedUser, businessId: string, claimCode: string) {
  const { id } = await loyaltyBusiness(user, businessId);
  return prisma.$transaction(async tx => {
    if (!(await tx.loyaltyEntry.updateMany({ where: { businessId: id, claimCode, claimedAt: null, pointsDelta: { lt: 0 } }, data: { claimedAt: new Date() } })).count) throw new LoyaltyError('Invalid or already used redemption.');
    await tx.auditLog.create({ data: { businessId: id, userId: user.id, action: 'loyalty.claim_confirmed', entity: 'loyalty_claim', entityId: claimCode } });
    const entry = await tx.loyaltyEntry.findUniqueOrThrow({ where: { claimCode }, select: { rewardName: true } });
    return entry.rewardName;
  });
}

export async function getCatalog(businessId: string) {
  const [rewards, tiers] = await Promise.all([
    prisma.loyaltyReward.findMany({ where: { businessId }, orderBy: [{ points: 'asc' }, { id: 'asc' }] }),
    prisma.loyaltyTier.findMany({ where: { businessId }, orderBy: { threshold: 'asc' } }),
  ]);
  return { rewards, tiers };
}

async function walletIdentity(tx: Prisma.TransactionClient, publicId: string, code: string) {
  const parsed = parsePublicId(publicId);
  if (!parsed || !/^[A-Za-z0-9_-]{32}$/.test(code)) throw new LoyaltyError('Wallet unavailable.');
  const accessHash = hash(code);
  const customer = await tx.customer.findFirst({ where: { loyaltyAccessHash: accessHash, business: { publicId: parsed, status: 'ACTIVE', loyaltyProgram: { enabled: true } } }, select: { id: true, businessId: true, loyaltyPoints: true, loyaltyLifetimePoints: true } });
  if (!customer) throw new LoyaltyError('Wallet unavailable.');
  return { ...customer, accessHash };
}

export async function readWallet(publicId: string, code: string) {
  const customer = await walletIdentity(prisma, publicId, code);
  const [program, catalog, entries] = await Promise.all([
    prisma.loyaltyProgram.findUniqueOrThrow({ where: { businessId: customer.businessId } }),
    getCatalog(customer.businessId),
    prisma.loyaltyEntry.findMany({ where: { businessId: customer.businessId, customerId: customer.id }, orderBy: { createdAt: 'desc' }, take: 50,
      select: { id: true, pointsDelta: true, rewardName: true, claimCode: true, claimedAt: true, createdAt: true } }),
  ]);
  const lifetime = customer.loyaltyLifetimePoints;
  return {
    balance: customer.loyaltyPoints, lifetime: lifetime.toString(),
    tiers: catalog.tiers.map(({ nameAr, nameEn, threshold }) => ({ nameAr, nameEn, threshold, reached: lifetime >= BigInt(threshold) })),
    rewards: [{ id: 'legacy', nameAr: program.rewardName, nameEn: null, points: program.rewardCost, minLifetimePoints: 0 }, ...catalog.rewards.filter(r => r.enabled).map(({ id, nameAr, nameEn, points, minLifetimePoints }) => ({ id, nameAr, nameEn, points, minLifetimePoints }))].map(r => ({ ...r, eligible: lifetime >= BigInt(r.minLifetimePoints) && customer.loyaltyPoints >= r.points })),
    entries,
  };
}

export async function redeemFromWallet(publicId: string, code: string, rewardId: string, requestId: string) {
  if (!/^[a-f0-9-]{36}$/i.test(requestId)) throw new LoyaltyError('Invalid request.');
  return prisma.$transaction(async tx => {
    const customer = await walletIdentity(tx, publicId, code);
    const reference = 'wallet:' + requestId;
    const identity = { businessId_reference: { businessId: customer.businessId, reference } };
    // Lock this customer before checking the ledger; retries and concurrent requests cannot double-spend.
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "customers" WHERE id = ${customer.id} AND "businessId" = ${customer.businessId} AND "loyaltyAccessHash" = ${customer.accessHash} FOR UPDATE`;
    if (!locked.length) throw new LoyaltyError('Wallet unavailable.');
    const previous = await tx.loyaltyEntry.findUnique({ where: identity });
    if (previous) {
      if (previous.customerId !== customer.id || !previous.claimCode || previous.note !== rewardId) throw new LoyaltyError('Invalid request.');
      return previous.claimCode;
    }
    const program = await tx.loyaltyProgram.findUnique({ where: { businessId: customer.businessId } });
    if (!program?.enabled) throw new LoyaltyError('Wallet unavailable.');
    const reward = rewardId === 'legacy'
      ? { nameAr: program.rewardName, points: program.rewardCost, minLifetimePoints: 0 }
      : await tx.loyaltyReward.findFirst({ where: { id: rewardId, businessId: customer.businessId, enabled: true } });
    if (!reward) throw new LoyaltyError('Reward unavailable.');
    if (!(await tx.customer.updateMany({ where: { id: customer.id, businessId: customer.businessId, loyaltyAccessHash: customer.accessHash, loyaltyPoints: { gte: reward.points }, loyaltyLifetimePoints: { gte: BigInt(reward.minLifetimePoints) } }, data: { loyaltyPoints: { decrement: reward.points } } })).count) throw new LoyaltyError('Insufficient points or level.');
    const claimCode = randomUUID();
    await tx.loyaltyEntry.create({ data: { businessId: customer.businessId, customerId: customer.id, reference, pointsDelta: -reward.points, rewardName: reward.nameAr, claimCode, note: rewardId } });
    return claimCode;
  });
}
