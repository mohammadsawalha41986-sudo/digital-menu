import { z } from 'zod';
import { consume, clientIdentity } from '@/server/security/rate-limit';
import { readWallet, redeemFromWallet } from '@/server/loyalty/wallet';
import { LoyaltyError } from '@/server/loyalty/service';

const schema = z.object({ publicId: z.string().max(20), code: z.string().regex(/^[A-Za-z0-9_-]{32}$/), rewardId: z.string().max(100).optional(), requestId: z.string().uuid().optional() });
const response = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(request: Request) {
  if (consume({ namespace: 'loyalty-wallet', windowMs: 60_000, max: 30 }, clientIdentity(request)).limited) return response({ error: 'TRY_LATER' }, 429);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return response({ error: 'INVALID_REQUEST' }, 400);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return response({ error: 'INVALID_REQUEST' }, 400);
  const { publicId, code, rewardId, requestId } = parsed.data;
  if (Boolean(rewardId) !== Boolean(requestId)) return response({ error: 'INVALID_REQUEST' }, 400);
  try {
    const claimCode = rewardId && requestId ? await redeemFromWallet(publicId, code, rewardId, requestId) : undefined;
    return response({ ...await readWallet(publicId, code), claimCode });
  } catch (error) {
    if (error instanceof LoyaltyError) return response({ error: 'WALLET_OR_REWARD_UNAVAILABLE' }, 403);
    return response({ error: 'TRY_LATER' }, 503);
  }
}
