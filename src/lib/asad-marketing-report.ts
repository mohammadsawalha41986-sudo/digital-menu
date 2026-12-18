/** Platform-wide policy, including restaurants created in the future. */
export function isNonFinancialMarketing(publicId: string): boolean {
  void publicId; // Scope is deliberately universal.
  return true;
}

/** Marketing never calculates ROAS from internal order data. */
export function marketingReportRoas(publicId: string, revenueMinor: number, spendMinor: number): number | null {
  void publicId; void revenueMinor; void spendMinor; // Preserve the legacy call contract.
  return null;
}
