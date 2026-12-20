import { readSectionPlan, type SectionPlan } from './section-plan';
import { readCollections, type CollectionLayouts } from './collections';
import { readDailyOfferLayout, type DailyOfferLayout } from './daily-offer-layout';
import { readHeroBannerLayout, type HeroBannerLayout } from './hero-banner-layout';
import { readCategoryNavigation, type CategoryNavigation } from './category-navigation';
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
  { key: 'categoryDirectory', label: 'دليل الأقسام المصوّر · Category directory' },
  { key: 'newItemsSection', label: 'جديدنا · New items section' },
  { key: 'popularSection', label: 'مختارات المطعم · Featured dishes section' },
  { key: 'chefsPickSection', label: 'اختيارات الشيف · Chef’s picks section' },
  { key: 'todaysOffersSection', label: 'مختارات التوفير · Savings picks' },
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
  categoryNavigation: CategoryNavigation;
  heroBannerLayout: HeroBannerLayout;
  dailyOfferLayout: DailyOfferLayout;
  sectionPlan: SectionPlan | null;
  collectionLayouts: CollectionLayouts | null;
  dealsSection: boolean;
  /** Visual styling of dish cards. */
  cardStyle: ProductCardStyle;
  /** Corner geometry of buttons & CTAs. */
  buttonStyle: ButtonStyle;
  /** New promotions are opt-in and use the existing Visual Studio draft. */
  offerPopupEnabled: boolean;
  promotionBannersEnabled: boolean;
  popupOfferKey: string | null;
  /** Existing offer key -> existing category key; no database IDs or URLs. */
  promotionBannerAfter: Record<string, string>;
  /** Explicit campaign positions; absent keeps legacy placement behaviour. */
  promotionBannerSlots: Record<string, string[]>;
  pageSectionOrder: string[] | null;

}

const VALID_CATEGORY_STYLES: readonly CategoryRailStyle[] = ['circles', 'tiles', 'pills'];
const VALID_CARD_STYLES: readonly ProductCardStyle[] = ['elevated', 'bordered', 'glass', 'minimal'];
const VALID_BUTTON_STYLES: readonly ButtonStyle[] = ['pill', 'rounded', 'sharp'];

const safeKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[a-zA-Z0-9_-]{1,96}$/.test(value) &&
  !['__proto__', 'constructor', 'prototype'].includes(value);

export function readPromotionBannerAfter(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value)
    .filter(([offer, category]) => safeKey(offer) && safeKey(category)).slice(0, 50)) as Record<string, string>;
}

export const PROMOTION_PAGE_SLOTS = [
  { key: 'top', label: 'أعلى الصفحة' },
  { key: 'after-hero', label: 'أسفل البانر الرئيسي' },
  { key: 'after-menu', label: 'بعد قائمة الأطباق' },
  { key: 'before-location', label: 'قبل الموقع والتواصل' },
  { key: 'bottom', label: 'قبل التذييل' },
] as const;
export function readPromotionBannerSlots(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([key, slots]) => safeKey(key) && Array.isArray(slots)).slice(0, 50)
    .map(([key, slots]) => [key, [...new Set((slots as unknown[]).filter((slot): slot is string =>
      typeof slot === 'string' && (slot === 'auto' || PROMOTION_PAGE_SLOTS.some(x => x.key === slot) || (slot.startsWith('category:') && safeKey(slot.slice(9))))))].slice(0, 20)]));
}

export const NORIVA_PAGE_SECTIONS = ['hero', 'menu', 'offers', 'reviews', 'location'] as const;
export function readPageSectionOrder(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length !== NORIVA_PAGE_SECTIONS.length ||
    new Set(value).size !== value.length || !value.every(v => (NORIVA_PAGE_SECTIONS as readonly string[]).includes(v))) return null;
  return [...value];
}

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
    offerPopupEnabled: fields.offerPopupEnabled === true,
    promotionBannersEnabled: fields.promotionBannersEnabled === true,
    popupOfferKey: safeKey(fields.popupOfferKey) ? fields.popupOfferKey : null,
    promotionBannerAfter: readPromotionBannerAfter(fields.promotionBannerAfter),
    promotionBannerSlots: readPromotionBannerSlots(fields.promotionBannerSlots),
    pageSectionOrder: readPageSectionOrder(fields.pageSectionOrder),
    themePreset,
    categoryStyle,
    categoryNavigation: readCategoryNavigation(fields.categoryNavigation),
    heroBannerLayout: readHeroBannerLayout(fields.heroBannerLayout),
    dailyOfferLayout: readDailyOfferLayout(fields.dailyOfferLayout),
    sectionPlan: readSectionPlan(fields.sectionPlan),
    collectionLayouts: readCollections(fields.collectionLayouts),
    dealsSection: fields.dealsSection !== false,
    cardStyle,
    buttonStyle,
  };
}
