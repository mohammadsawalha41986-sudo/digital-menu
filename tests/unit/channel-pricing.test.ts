import { describe, expect, it } from 'vitest';
import { estimateChannelPricing } from '@/lib/channel-pricing';

const input = {
  priceMinor: 4000,
  discountMinor: 500,
  costMinor: 1200,
  deliveryMinor: 700,
  fixedPaymentMinor: 100,
  commissionRate: 20,
  paymentRate: 2.5,
  taxOnFeesRate: 15,
};

describe('channel settlement estimates', () => {
  it('computes fees and contribution in minor currency units', () => {
    expect(estimateChannelPricing(input)).toEqual({
      chargedMinor: 3500,
      commissionMinor: 700,
      paymentMinor: 188,
      feeTaxMinor: 133,
      settlementMinor: 1779,
      contributionMinor: 579,
    });
  });

  it('rejects an invalid discount or rate', () => {
    expect(estimateChannelPricing({ ...input, discountMinor: 4001 })).toBeNull();
    expect(estimateChannelPricing({ ...input, commissionRate: 105 })).toBeNull();
    expect(estimateChannelPricing({ ...input, costMinor: Number.NaN })).toBeNull();
  });
});
