import { z } from 'zod';
import { deliveryZoneName } from '@/lib/delivery';

const deliveryOverrideSchema = z.object({
  origin: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).nullable(),
  zones: z.array(z.object({
    maxKm: z.number().min(0.1).max(100),
    feeMinor: z.number().int().min(0).max(10_000_000),
    nameAr: z.string().nullable(),
    nameEn: z.string().nullable(),
  })).max(10),
});

export function readDeliveryOverride(value: unknown) {
  const parsed = deliveryOverrideSchema.safeParse(value);
  if (!parsed.success) return null;
  return {
    origin: parsed.data.origin,
    zones: parsed.data.zones.map(({ maxKm, feeMinor, nameAr, nameEn }) => ({ maxKm, feeMinor, ...deliveryZoneName({ nameAr, nameEn }) })),
  };
}
