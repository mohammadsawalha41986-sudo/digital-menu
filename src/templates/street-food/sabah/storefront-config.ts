import {
  isNorivaV5ThemeKey,
  type ButtonStyle,
  type CategoryRailStyle,
  type ProductCardStyle,
  type StorefrontThemeKey,
} from '@/design/noriva-v5-themes';
import { resolveStorefrontPreset, type StorefrontPreset } from './storefront-presets';

export const STOREFRONT_CONTROLS = [
  { key: 'onlyAvailableCategories', label: 'إخفاء الأقسام دون أصناف متاحة · Hide categories without available dishes' },
  { key: 'categoryDirectory', label: 'دليل الأقسام المصوّر · Visual category directory' },
  { key: 'newItemsSection', label: 'جديدنا · New items section' },
  { key: 'popularSection', label: 'مختارات المطعم · Featured dishes section' },
  { key: 'chefsPickSection', label: 'اختيارات الشيف · Chef’s picks section' },
  { key: 'todaysOffersSection', label: 'عروض اليوم · Today’s offers spotlight' },
  { key: 'familyMealsSection', label: 'الوجبات العائلية · Family meals section' },
  { key: 'classicsSection', label: 'شعبيات أسد · Asad Classics section' },
  { key: 'catering', label: 'الولائم والشركات · Catering section' },
  { key: 'branchSelection', label: 'اختيار الفرع · Branch selection' },
  { key: 'mobileNavigation', label: 'شريط التنقل السفلي · Bottom navigation dock' },
  { key: 'favoritesEnabled', label: 'المفضلة للعميل · Customer favorites' },
  { key: 'comboBuilderEnabled', label: 'بناء الكومبو الذكي · Interactive combo builder' },
  { key: 'smartSellingEnabled', label: 'البيع الذكي (Upsell & Cross-sell) · Smart selling suggestions' },
  { key: 'deliveryChannelsBar', label: 'شريط تطبيقات التوصيل · Delivery platforms bar' },
  { key: 'cloudKitchenMode', label: 'وضع المطبخ السحابي (توصيل فقط) · Cloud kitchen mode (hide dine-in)' },
] as const;

export type StorefrontBooleanKey = (typeof STOREFRONT_CONTROLS)[number]['key'];

export interface StorefrontConfig extends Record<StorefrontBooleanKey, boolean> {
  /** V4 layout preset key (preserved for backward compatibility). */
  preset: StorefrontPreset;
  usePresetLayout: boolean;
  /** Selected NORIVA V5 theme preset, or `'classic'` for untouched legacy look. */
  themePreset: StorefrontThemeKey;
  /** How categories are rendered in the sticky / top rail. */
  categoryStyle: CategoryRailStyle;
  /** Visual styling of dish cards. */
  cardStyle: ProductCardStyle;
  /** Corner geometry of buttons & CTAs. */
  buttonStyle: ButtonStyle;
}

const VALID_CATEGORY_STYLES: readonly CategoryRailStyle[] = ['circles', 'tiles', 'pills'];
const VALID_CARD_STYLES: readonly ProductCardStyle[] = ['elevated', 'bordered', 'glass', 'minimal'];
const VALID_BUTTON_STYLES: readonly ButtonStyle[] = ['pill', 'rounded', 'sharp'];

export function readStorefrontConfig(value: unknown): StorefrontConfig {
  const fields =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};

  const themePreset: StorefrontThemeKey = isNorivaV5ThemeKey(fields.themePreset)
    ? fields.themePreset
    : 'classic';

  const categoryStyle: CategoryRailStyle = VALID_CATEGORY_STYLES.includes(
    fields.categoryStyle as CategoryRailStyle,
  )
    ? (fields.categoryStyle as CategoryRailStyle)
    : 'circles';

  const cardStyle: ProductCardStyle = VALID_CARD_STYLES.includes(
    fields.cardStyle as ProductCardStyle,
  )
    ? (fields.cardStyle as ProductCardStyle)
    : 'elevated';

  const buttonStyle: ButtonStyle = VALID_BUTTON_STYLES.includes(
    fields.buttonStyle as ButtonStyle,
  )
    ? (fields.buttonStyle as ButtonStyle)
    : 'pill';

  return {
    preset: resolveStorefrontPreset(fields.preset).key,
    usePresetLayout: fields.usePresetLayout === true,
    onlyAvailableCategories: fields.onlyAvailableCategories !== false,
    categoryDirectory: fields.categoryDirectory !== false,
    newItemsSection: fields.newItemsSection !== false,
    popularSection: fields.popularSection !== false,
    chefsPickSection: fields.chefsPickSection !== false,
    todaysOffersSection: fields.todaysOffersSection !== false,
    familyMealsSection: fields.familyMealsSection !== false,
    classicsSection: fields.classicsSection !== false,
    catering: fields.catering !== false,
    branchSelection: fields.branchSelection !== false,
    mobileNavigation: fields.mobileNavigation !== false,
    favoritesEnabled: fields.favoritesEnabled !== false,
    comboBuilderEnabled: fields.comboBuilderEnabled !== false,
    smartSellingEnabled: fields.smartSellingEnabled !== false,
    deliveryChannelsBar: fields.deliveryChannelsBar !== false,
    cloudKitchenMode: fields.cloudKitchenMode === true,
    themePreset,
    categoryStyle,
    cardStyle,
    buttonStyle,
  };
}
