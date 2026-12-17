import { ASAD_METRICOOL_DEFAULTS } from '@/lib/marketing-integrations';

/** Asad and Sabah Al Lail Al Sahafa exclude all order and revenue data from marketing. */
export function isNonFinancialMarketing(publicId: string): boolean {
  return publicId === ASAD_METRICOOL_DEFAULTS.publicId || publicId === 'SBH001';
}

/** Never calculate financial attribution for an excluded restaurant. */
export function marketingReportRoas(publicId: string, revenueMinor: number, spendMinor: number): number | null {
  if (isNonFinancialMarketing(publicId)) return null;
  return spendMinor > 0 && revenueMinor > 0 ? Math.round((revenueMinor / spendMinor) * 100) / 100 : null;
}
