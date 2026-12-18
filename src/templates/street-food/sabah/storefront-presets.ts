/** Restaurant-level opt-in presets. Existing restaurants remain visually unchanged
 * until a manager selects one. Brand colours and fonts remain independent. */
export const STOREFRONT_PRESETS = [
  { key: 'classic', label: 'التصميم الحالي · Current design', layout: 'grid' },
  { key: 'premium-restaurant', label: 'مطعم فاخر · Premium Restaurant', layout: 'large' },
  { key: 'fast-food', label: 'وجبات سريعة · Fast Food', layout: 'grid' },
  { key: 'traditional-arabic', label: 'مطعم عربي · Traditional Arabic Restaurant', layout: 'grid' },
  { key: 'cafe-lounge', label: 'مقهى ولاونج · Café & Lounge', layout: 'list' },
  { key: 'cloud-kitchen', label: 'مطبخ سحابي · Cloud Kitchen', layout: 'list' },
  { key: 'modern-minimal', label: 'عصري وبسيط · Modern Minimal', layout: 'grid' },
  { key: 'image-first', label: 'الصور أولاً · Image-First Menu', layout: 'large' },
] as const;

export type StorefrontPreset = (typeof STOREFRONT_PRESETS)[number]['key'];
export function resolveStorefrontPreset(value: unknown) {
  return STOREFRONT_PRESETS.find((preset) => preset.key === value) ?? STOREFRONT_PRESETS[0];
}
