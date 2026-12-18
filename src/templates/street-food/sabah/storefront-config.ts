import { resolveStorefrontPreset, type StorefrontPreset } from './storefront-presets';

export const STOREFRONT_CONTROLS = [
  { key: 'onlyAvailableCategories', label: 'إخفاء الأقسام دون أصناف متاحة · Hide categories without available dishes' },
  { key: 'categoryDirectory', label: 'دليل الأقسام · Category directory' },
  { key: 'newItemsSection', label: 'جديدنا · New items section' },
  { key: 'popularSection', label: 'مختارات المطعم · Featured dishes section' },
  { key: 'classicsSection', label: 'شعبيات أسد · Asad Classics section' },
  { key: 'catering', label: 'الولائم والشركات · Catering section' },
  { key: 'branchSelection', label: 'اختيار الفرع · Branch selection' },
  { key: 'mobileNavigation', label: 'تنقل الجوال · Mobile navigation dock' },
] as const;

export type StorefrontConfig = Record<(typeof STOREFRONT_CONTROLS)[number]['key'], boolean> & { preset: StorefrontPreset; usePresetLayout: boolean };

export function readStorefrontConfig(value: unknown): StorefrontConfig {
  const fields = value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  return {
    preset: resolveStorefrontPreset(fields.preset).key,
    usePresetLayout: fields.usePresetLayout === true,
    onlyAvailableCategories: fields.onlyAvailableCategories !== false,
    categoryDirectory: fields.categoryDirectory !== false,
    newItemsSection: fields.newItemsSection !== false,
    popularSection: fields.popularSection !== false,
    classicsSection: fields.classicsSection !== false,
    catering: fields.catering !== false,
    branchSelection: fields.branchSelection !== false,
    mobileNavigation: fields.mobileNavigation !== false,
  };
}
