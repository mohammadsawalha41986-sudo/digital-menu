import { describe, expect, it } from 'vitest';
import { matchesMediaReview, type ReviewableMedia } from '@/lib/media-review';

const approved: ReviewableMedia = { altAr: 'أرز', altEn: 'Rice', sourceUrl: null, derivativeWidths: [320], items: ['rice'], quality: { level: 'GOOD' } };
describe('media review flags', () => {
  it('does not flag a complete, measured, single-dish image', () => {
    for (const filter of ['quality', 'missing-alt', 'shared', 'unoptimised', 'linked'] as const) {
      expect(matchesMediaReview(approved, filter)).toBe(false);
    }
  });
  it('flags uncertainty without judging dish identity', () => {
    expect(matchesMediaReview({ ...approved, quality: null }, 'quality')).toBe(true);
    expect(matchesMediaReview({ ...approved, altAr: ' ' }, 'missing-alt')).toBe(true);
    expect(matchesMediaReview({ ...approved, items: ['rice', 'rice', 'chicken'] }, 'shared')).toBe(true);
    expect(matchesMediaReview({ ...approved, items: ['rice', 'rice'] }, 'shared')).toBe(false);
  });
  it('does not require locally generated derivatives for an external link', () => {
    const linked = { ...approved, sourceUrl: 'https://example.com/rice.webp', derivativeWidths: [] };
    expect(matchesMediaReview(linked, 'linked')).toBe(true);
    expect(matchesMediaReview(linked, 'unoptimised')).toBe(false);
    expect(matchesMediaReview({ ...approved, derivativeWidths: [] }, 'unoptimised')).toBe(true);
  });
});
