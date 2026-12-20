import { isSectionStyle, readPhotoShape, type SectionStyle, type PhotoShape } from './section-layout';

export const COLLECTIONS = [
  {
    id: 'savings',
    flag: 'todaysOffersSection',
    ar: 'مختارات التوفير',
    en: 'Savings picks',
    rule: 'حتى ٨ أطباق متاحة عليها خصم أو وسم عرض · Up to 8 available dishes with a discount or offer tag',
  },
  {
    id: 'chef',
    flag: 'chefsPickSection',
    ar: 'اختيارات الشيف',
    en: 'Chef’s picks',
    rule: 'حتى ٦ أطباق متاحة لها صورة ووصف أو صورة وعلامة مميّز · Up to 6 available dishes with a photo and a description or featured flag',
  },
  {
    id: 'deals',
    flag: 'dealsSection',
    ar: 'العروض والتوفير',
    en: 'Deals & savings',
    rule: 'كل الأطباق المتاحة بخصم سارٍ، بترتيب شاشة الخصومات · All available discounted dishes in the order set in Discounts',
  },
  {
    id: 'recent',
    flag: 'newItemsSection',
    ar: 'جديدنا',
    en: 'New items',
    rule: 'الأطباق التي تحمل علامة جديد في إدارة الأطباق · Dishes marked new in the dish editor',
  },
] as const;
export type CollectionId = (typeof COLLECTIONS)[number]['id'];
type Presentation = { layout: SectionStyle; shape: PhotoShape };
export type CollectionLayouts = Record<CollectionId, Presentation>;

export function readCollections(value: unknown): CollectionLayouts | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const result = {} as CollectionLayouts;
  for (const { id } of COLLECTIONS) {
    const entry = (value as Record<string, Partial<Presentation>>)[id];
    result[id] = {
      layout: isSectionStyle(entry?.layout) ? entry.layout : 'auto',
      shape: readPhotoShape(entry?.shape),
    };
  }
  return result;
}

export function collectionsFromForm(data: FormData) {
  const layouts = Object.fromEntries(
    COLLECTIONS.map(({ id }) => [
      id,
      {
        layout: data.get(id + ':layout'),
        shape: data.get(id + ':shape'),
      },
    ]),
  );
  const flags = Object.fromEntries(COLLECTIONS.map(({ id, flag }) => [flag, data.has(id + ':visible')]));
  return { ...flags, collectionLayouts: readCollections(layouts) };
}
