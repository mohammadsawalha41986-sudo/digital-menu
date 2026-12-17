/** Objective review flags only. Shared photos can be legitimate and a missing
 * label is not proof that the picture is incorrect. Never auto-reassign. */
export interface ReviewableMedia {
  altAr: string | null;
  altEn: string | null;
  sourceUrl: string | null;
  derivativeWidths: number[];
  items: string[];
  quality: { level: 'GOOD' | 'FAIR' | 'POOR' } | null;
}
export const MEDIA_REVIEW_FILTERS = [
  { key: 'all', label: 'الكل · All' },
  { key: 'missing-alt', label: 'وصف بديل ناقص · Missing alt text' },
  { key: 'quality', label: 'مراجعة الجودة · Quality review' },
  { key: 'shared', label: 'صور مشتركة · Shared dish photos' },
  { key: 'unoptimised', label: 'دون نسخ مصغرة · No smaller versions' },
  { key: 'linked', label: 'روابط خارجية · External images' },
] as const;
export type MediaReviewFilter = (typeof MEDIA_REVIEW_FILTERS)[number]['key'];
export function matchesMediaReview(entry: ReviewableMedia, filter: MediaReviewFilter): boolean {
  switch (filter) {
    case 'missing-alt': return !entry.altAr?.trim() || !entry.altEn?.trim();
    case 'quality': return !entry.quality || entry.quality.level !== 'GOOD';
    case 'shared': return new Set(entry.items).size > 1;
    case 'unoptimised': return !entry.sourceUrl && entry.derivativeWidths.length === 0;
    case 'linked': return Boolean(entry.sourceUrl);
    default: return true;
  }
}
