import { createHash, randomBytes } from 'node:crypto';
import { parsePublicId } from '@/lib/public-id';
import { prisma } from '@/server/db/client';

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function createOrderTracking() {
  const token = randomBytes(24).toString('base64url');
  return { token, hash: digest(token) };
}

export async function readOrderTracking(rawPublicId: string, token: string) {
  const publicId = parsePublicId(rawPublicId);
  if (!publicId || !/^[a-zA-Z0-9_-]{32}$/.test(token)) return null;

  return prisma.customerOrder.findFirst({
    where: { trackingTokenHash: digest(token), business: { publicId, status: 'ACTIVE' } },
    select: {
      status: true,
      updatedAt: true,
      business: { select: { nameAr: true, nameEn: true } },
    },
  });
}
