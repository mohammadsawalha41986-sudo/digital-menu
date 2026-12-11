import { z } from 'zod';

export const PAYMENT_METHODS = ['CASH', 'CARD_ON_RECEIPT'] as const;

export const directOrderPolicySchema = z.object({
  enabled: z.boolean(),
  deliveryEnabled: z.boolean(),
  minimumMinor: z.number().int().min(0).max(100_000_000),
  freeFromMinor: z.number().int().min(1).max(100_000_000).nullable(),
  etaMinutes: z.number().int().min(1).max(720).nullable(),
  includedTaxBps: z.number().int().min(0).max(10_000),
  paymentMethods: z.array(z.enum(PAYMENT_METHODS)).min(1).max(PAYMENT_METHODS.length),
});

export type DirectOrderPolicy = z.infer<typeof directOrderPolicySchema>;

export function readDirectOrderPolicy(value: unknown): DirectOrderPolicy | null {
  const parsed = directOrderPolicySchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
