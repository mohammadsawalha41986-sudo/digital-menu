import { z } from 'zod';
import { DISCOUNT_MODES, type DiscountRule } from '@/lib/discount';

const ruleSchema = z.discriminatedUnion('enabled', [
  z.object({ enabled: z.literal(false) }),
  z.object({
    enabled: z.literal(true), mode: z.enum(DISCOUNT_MODES), value: z.number().int().positive(),
    startsAt: z.iso.datetime().nullable(), endsAt: z.iso.datetime().nullable(),
  }),
]);

export function readBranchDiscount(input: unknown): DiscountRule | null {
  const parsed = ruleSchema.safeParse(input);
  if (!parsed.success) return null;
  const rule = parsed.data;
  return rule.enabled ? {
    ...rule, branchKeys: [],
    startsAt: rule.startsAt ? new Date(rule.startsAt) : null,
    endsAt: rule.endsAt ? new Date(rule.endsAt) : null,
  } : { enabled: false, branchKeys: [], mode: null, value: null, startsAt: null, endsAt: null };
}
