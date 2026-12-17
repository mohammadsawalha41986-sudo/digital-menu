import { describe, it, expect } from 'vitest';
import { isNonFinancialMarketing, marketingReportRoas } from '@/lib/asad-marketing-report';

describe('Restaurant non-financial marketing policy', () => {
  it('excludes Asad and Sabah Al Lail Al Sahafa, preserving other business functionality', () => {
    expect(isNonFinancialMarketing('DG9PP1')).toBe(true);
    expect(isNonFinancialMarketing('SBH001')).toBe(true);
    expect(isNonFinancialMarketing('CXGS1B')).toBe(false);
    expect(isNonFinancialMarketing('OTHER1')).toBe(false);
  });
  it('does not label unattributed Asad menu revenue as ROAS', () => {
    expect(marketingReportRoas('DG9PP1', 15320, 5000)).toBeNull();
    expect(marketingReportRoas('SBH001', 92500, 5000)).toBeNull();
  });
  it('preserves existing reporting behavior for other restaurants', () => {
    expect(marketingReportRoas('OTHER1', 7400, 2000)).toBe(3.7);
    expect(marketingReportRoas('OTHER1', 7400, 0)).toBeNull();
  });
});
