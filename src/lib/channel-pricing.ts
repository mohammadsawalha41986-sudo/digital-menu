export const SALES_CHANNELS = [
  'HungerStation', 'Keeta', 'Jahez', 'Ninja', 'The Chefz', 'ToYou',
  'Website', 'WhatsApp', 'Direct Delivery',
] as const;

export interface ChannelPricingInput {
  priceMinor: number;
  discountMinor: number;
  costMinor: number;
  deliveryMinor: number;
  fixedPaymentMinor: number;
  commissionRate: number;
  paymentRate: number;
  taxOnFeesRate: number;
}

/**
 * A settlement estimate using the entered agreement. Percentages apply to
 * the collected item price after the restaurant-funded discount. Delivery
 * and the fixed payment charge are supplied as expenses for this order.
 */
export function estimateChannelPricing(input: ChannelPricingInput) {
  const { priceMinor, discountMinor, costMinor, deliveryMinor, fixedPaymentMinor, commissionRate, paymentRate, taxOnFeesRate } = input;
  const amounts = [priceMinor, discountMinor, costMinor, deliveryMinor, fixedPaymentMinor];
  const rates = [commissionRate, paymentRate, taxOnFeesRate];
  if (amounts.some((amount) => !Number.isSafeInteger(amount) || amount < 0 || amount > 100_000_000)) return null;
  if (rates.some((rate) => !Number.isFinite(rate) || rate < 0 || rate > 100)) return null;
  if (discountMinor > priceMinor) return null;

  const chargedMinor = priceMinor - discountMinor;
  const commissionMinor = Math.round(chargedMinor * commissionRate / 100);
  const paymentMinor = Math.round(chargedMinor * paymentRate / 100) + fixedPaymentMinor;
  const feeTaxMinor = Math.round((commissionMinor + paymentMinor) * taxOnFeesRate / 100);
  const settlementMinor = chargedMinor - commissionMinor - paymentMinor - feeTaxMinor - deliveryMinor;
  const contributionMinor = settlementMinor - costMinor;

  return { chargedMinor, commissionMinor, paymentMinor, feeTaxMinor, settlementMinor, contributionMinor };
}
