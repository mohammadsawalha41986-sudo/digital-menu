import { ASAD_METRICOOL_DEFAULTS } from '@/lib/marketing-integrations';

/** Campaign attribution is not yet recorded on Asad orders. Never label gross menu revenue as ROAS. */
export function marketingReportRoas(publicId: string, revenueMinor: number, spendMinor: number): number | null {
  if (publicId === ASAD_METRICOOL_DEFAULTS.publicId) return null;
  return spendMinor > 0 && revenueMinor > 0 ? Math.round((revenueMinor / spendMinor) * 100) / 100 : null;
}
