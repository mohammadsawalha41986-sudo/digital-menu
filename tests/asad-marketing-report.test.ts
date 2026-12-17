import { describe, it, expect } from 'vitest';
import { marketingReportRoas } from '@/lib/asad-marketing-report';

describe('Asad campaign attribution guard', () => {
  it('does not label unattributed Asad menu revenue as ROAS', () => {
    expect(marketingReportRoas('DG9PP1', 15320, 5000)).toBeNull();
  });
  it('preserves existing reporting behavior for other restaurants', () => {
    expect(marketingReportRoas('OTHER1', 7400, 2000)).toBe(3.7);
    expect(marketingReportRoas('OTHER1', 7400, 0)).toBeNull();
  });
});
