import { contrastRatio, readableForeground, readableOn } from './brand';

/**
 * NORIVA Digital Menu V5 — Central Design Engine & 10 Premium Theme Presets.
 *
 * Every restaurant renders through one shared, maintainable component architecture
 * while receiving a distinct visual personality through CSS custom properties,
 * design tokens, geometry scales, category presentation modes, and light/dark palettes.
 *
 * No theme ever overrides a restaurant's menu content, prices, QR code, or URL.
 */

export const NORIVA_V5_THEME_KEYS = [
  'arabian-premium',
  'modern-fast-food',
  'cinematic-dark',
  'luxury-dining',
  'modern-casual',
  'coffee-house',
  'breakfast-brunch',
  'cloud-kitchen-express',
  'healthy-organic',
  'sweet-desserts',
] as const;

export type NorivaV5ThemeKey = (typeof NORIVA_V5_THEME_KEYS)[number];
export type StorefrontThemeKey = 'classic' | NorivaV5ThemeKey;

export type CategoryRailStyle = 'circles' | 'tiles' | 'pills';
export type ProductCardStyle = 'elevated' | 'bordered' | 'glass' | 'minimal';
export type ButtonStyle = 'pill' | 'rounded' | 'sharp';

export interface NorivaV5ThemePreset {
  key: NorivaV5ThemeKey;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  tone: 'light' | 'dark';
  recommendedForAr: string;
  recommendedForEn: string;
  /** Core visual tokens applied when an operator selects this preset. */
  colors: {
    colorPrimary: string;
    colorSecondary: string;
    colorAccent: string;
    colorBackground: string;
    colorSurface: string;
    colorText: string;
    colorMuted: string;
    colorBorder: string;
    menuPage: string;
    menuCard: string;
    menuPrice: string;
    menuSale: string;
  };
  /** Header & bottom navigation surface tokens. */
  chrome: {
    headerBg: string;
    headerFg: string;
    dockBg: string;
    dockFg: string;
    dockActiveBg: string;
    dockActiveFg: string;
    badgeBg: string;
    badgeFg: string;
  };
  typography: {
    fontHeading: string;
    fontBody: string;
    textScale: 'sm' | 'md' | 'lg';
    spacing: 'compact' | 'regular' | 'airy';
  };
  layout: {
    radiusScale: 'none' | 'sm' | 'md' | 'lg';
    imageShape: 'landscape' | 'square' | 'portrait';
    categoryStyle: CategoryRailStyle;
    cardStyle: ProductCardStyle;
    buttonStyle: ButtonStyle;
    defaultVariant: 'a' | 'b' | 'c';
    cloudKitchenMode: boolean;
  };
}

export const NORIVA_V5_THEMES: Record<NorivaV5ThemeKey, NorivaV5ThemePreset> = {
  'arabian-premium': {
    key: 'arabian-premium',
    nameAr: 'الفخامة العربية · Arabian Premium',
    nameEn: 'Arabian Premium',
    taglineAr: 'كحلي ملكي، ذهبي دافئ، وبطاقات بيضاء راقية للأطباق السعودية والشرقية.',
    taglineEn: 'Royal navy, warm gold, and crisp ivory cards tailored for Gulf & heritage dining.',
    tone: 'light',
    recommendedForAr: 'أسد الحمراء البخاري، المطاعم التراثية والشعبية الراقية',
    recommendedForEn: 'Asad Al Hamra Al Bukhari, Gulf heritage & fine Arabic kitchens',
    colors: {
      colorPrimary: '#0B203D',
      colorSecondary: '#174575',
      colorAccent: '#D9A438',
      colorBackground: '#F7F8FB',
      colorSurface: '#FFFFFF',
      colorText: '#0F1C2E',
      colorMuted: '#5A6B82',
      colorBorder: '#DCE3EE',
      menuPage: '#F7F8FB',
      menuCard: '#FFFFFF',
      menuPrice: '#174575',
      menuSale: '#C82829',
    },
    chrome: {
      headerBg: '#0B203D',
      headerFg: '#FFFFFF',
      dockBg: '#0B203D',
      dockFg: '#CBD5E1',
      dockActiveBg: '#D9A438',
      dockActiveFg: '#0B203D',
      badgeBg: '#D9A438',
      badgeFg: '#0B203D',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'regular',
    },
    layout: {
      radiusScale: 'lg',
      imageShape: 'landscape',
      categoryStyle: 'circles',
      cardStyle: 'elevated',
      buttonStyle: 'pill',
      defaultVariant: 'a',
      cloudKitchenMode: false,
    },
  },

  'modern-fast-food': {
    key: 'modern-fast-food',
    nameAr: 'الوجبات السريعة العصرية · Modern Fast Food',
    nameEn: 'Modern Fast Food',
    taglineAr: 'تصفح سريع، صور دائرية للأقسام، أزرار إضافة بارزة، وعروض كومبو عالية التحويل.',
    taglineEn: 'High-conversion QSR storefront with circular category rail, bold CTAs, and combo strips.',
    tone: 'light',
    recommendedForAr: 'مطاعم البرجر، البيتزا، البروستد، والوجبات السريعة',
    recommendedForEn: 'Burgers, pizza, fried chicken & QSR chains',
    colors: {
      colorPrimary: '#D92B2B',
      colorSecondary: '#991B1B',
      colorAccent: '#F59E0B',
      colorBackground: '#FCF8F3',
      colorSurface: '#FFFFFF',
      colorText: '#1A1412',
      colorMuted: '#6B5D55',
      colorBorder: '#EFE5D8',
      menuPage: '#FCF8F3',
      menuCard: '#FFFFFF',
      menuPrice: '#C81E1E',
      menuSale: '#D92B2B',
    },
    chrome: {
      headerBg: '#FFFFFF',
      headerFg: '#1A1412',
      dockBg: '#FFFFFF',
      dockFg: '#57534E',
      dockActiveBg: '#D92B2B',
      dockActiveFg: '#FFFFFF',
      badgeBg: '#D92B2B',
      badgeFg: '#FFFFFF',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'compact',
    },
    layout: {
      radiusScale: 'lg',
      imageShape: 'square',
      categoryStyle: 'circles',
      cardStyle: 'elevated',
      buttonStyle: 'pill',
      defaultVariant: 'a',
      cloudKitchenMode: false,
    },
  },

  'cinematic-dark': {
    key: 'cinematic-dark',
    nameAr: 'السينمائي الداكن · Cinematic Dark',
    nameEn: 'Cinematic Dark',
    taglineAr: 'خلفية فحمية داكنة مع لمسات برتقالية نارية تبرز شهية البروستد والبرجر والمشويات.',
    taglineEn: 'Deep obsidian canvas with vibrant flame-orange CTAs built for bold grill & crispy menus.',
    tone: 'dark',
    recommendedForAr: 'تشيكنز بار (العارض)، البرجر الحرفي، البروستد والمشويات الليلية',
    recommendedForEn: 'Chickens Bar (Al Arid), craft burgers, crispy chicken & late-night grills',
    colors: {
      colorPrimary: '#FF6B00',
      colorSecondary: '#EA580C',
      colorAccent: '#F59E0B',
      colorBackground: '#0D0D10',
      colorSurface: '#18181D',
      colorText: '#F8FAFC',
      colorMuted: '#A1A1AA',
      colorBorder: '#2A2A32',
      menuPage: '#0D0D10',
      menuCard: '#18181D',
      menuPrice: '#FF8A33',
      menuSale: '#EF4444',
    },
    chrome: {
      headerBg: '#121216',
      headerFg: '#FFFFFF',
      dockBg: '#121216',
      dockFg: '#A1A1AA',
      dockActiveBg: '#FF6B00',
      dockActiveFg: '#0D0D10',
      badgeBg: '#FF6B00',
      badgeFg: '#0D0D10',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'regular',
    },
    layout: {
      radiusScale: 'lg',
      imageShape: 'square',
      categoryStyle: 'tiles',
      cardStyle: 'bordered',
      buttonStyle: 'pill',
      defaultVariant: 'a',
      cloudKitchenMode: false,
    },
  },

  'luxury-dining': {
    key: 'luxury-dining',
    nameAr: 'المطاعم الفاخرة · Luxury Dining',
    nameEn: 'Luxury Dining',
    taglineAr: 'أخضر زمردي عميق، ذهبي شامبانيا، وتفاصيل تحريرية راقية للضيافة الفاخرة.',
    taglineEn: 'Deep forest emerald, champagne gold, and editorial typography for fine dining.',
    tone: 'light',
    recommendedForAr: 'المطاعم الفاخرة، الستيك هاوس، والضيافة الفندقية',
    recommendedForEn: 'Fine dining, steakhouses & hotel restaurants',
    colors: {
      colorPrimary: '#143A2A',
      colorSecondary: '#1F513B',
      colorAccent: '#C49A45',
      colorBackground: '#FAF8F4',
      colorSurface: '#FFFFFF',
      colorText: '#14241C',
      colorMuted: '#5B6B62',
      colorBorder: '#E5DFD2',
      menuPage: '#FAF8F4',
      menuCard: '#FFFFFF',
      menuPrice: '#143A2A',
      menuSale: '#991B1B',
    },
    chrome: {
      headerBg: '#FAF8F4',
      headerFg: '#143A2A',
      dockBg: '#143A2A',
      dockFg: '#D1DDD6',
      dockActiveBg: '#C49A45',
      dockActiveFg: '#14241C',
      badgeBg: '#143A2A',
      badgeFg: '#FAF8F4',
    },
    typography: {
      fontHeading: 'amiri',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'airy',
    },
    layout: {
      radiusScale: 'md',
      imageShape: 'landscape',
      categoryStyle: 'circles',
      cardStyle: 'bordered',
      buttonStyle: 'rounded',
      defaultVariant: 'c',
      cloudKitchenMode: false,
    },
  },

  'modern-casual': {
    key: 'modern-casual',
    nameAr: 'العصري الدافئ · Modern Casual',
    nameEn: 'Modern Casual',
    taglineAr: 'كريمي دافئ وبني تيراكوتا حيوي يعكس أصالة الفطور والشاورما والمشويات.',
    taglineEn: 'Warm cream canvas with rich terracotta accents for vibrant all-day casual dining.',
    tone: 'light',
    recommendedForAr: 'صباح الليل (الصحافة)، مطاعم الشاورما والفطور والمشويات العائلية',
    recommendedForEn: 'Sabah Al Leil (Al Sahafa), shawarma, grills & all-day casual kitchens',
    colors: {
      colorPrimary: '#8C3B1F',
      colorSecondary: '#6E2B14',
      colorAccent: '#D99B38',
      colorBackground: '#FBF7F2',
      colorSurface: '#FFFFFF',
      colorText: '#231712',
      colorMuted: '#735D52',
      colorBorder: '#EDE1D5',
      menuPage: '#FBF7F2',
      menuCard: '#FFFFFF',
      menuPrice: '#8C3B1F',
      menuSale: '#C82829',
    },
    chrome: {
      headerBg: '#FFFFFF',
      headerFg: '#231712',
      dockBg: '#FFFFFF',
      dockFg: '#735D52',
      dockActiveBg: '#8C3B1F',
      dockActiveFg: '#FFFFFF',
      badgeBg: '#8C3B1F',
      badgeFg: '#FFFFFF',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'regular',
    },
    layout: {
      radiusScale: 'lg',
      imageShape: 'landscape',
      categoryStyle: 'circles',
      cardStyle: 'elevated',
      buttonStyle: 'rounded',
      defaultVariant: 'a',
      cloudKitchenMode: false,
    },
  },

  'coffee-house': {
    key: 'coffee-house',
    nameAr: 'المقاهي المختصة · Coffee House',
    nameEn: 'Coffee House',
    taglineAr: 'درجات الإسبريسو والشوفان والنحاس الدافئ لمحامص القهوة والمقاهي.',
    taglineEn: 'Oat-milk neutrals, espresso roast tones, and copper accents for specialty coffee.',
    tone: 'light',
    recommendedForAr: 'المقاهي المختصة، محامص القهوة، ولاونجات القهوة',
    recommendedForEn: 'Specialty coffee bars, roasteries & cafes',
    colors: {
      colorPrimary: '#2C1E16',
      colorSecondary: '#4A3426',
      colorAccent: '#B87333',
      colorBackground: '#F6F1E9',
      colorSurface: '#FFFDF9',
      colorText: '#231811',
      colorMuted: '#6E5C51',
      colorBorder: '#E5DACB',
      menuPage: '#F6F1E9',
      menuCard: '#FFFDF9',
      menuPrice: '#4A3426',
      menuSale: '#B45309',
    },
    chrome: {
      headerBg: '#2C1E16',
      headerFg: '#F6F1E9',
      dockBg: '#2C1E16',
      dockFg: '#D6C8BA',
      dockActiveBg: '#8C4F1C',
      dockActiveFg: '#FFFFFF',
      badgeBg: '#8C4F1C',
      badgeFg: '#FFFFFF',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'airy',
    },
    layout: {
      radiusScale: 'md',
      imageShape: 'square',
      categoryStyle: 'pills',
      cardStyle: 'minimal',
      buttonStyle: 'pill',
      defaultVariant: 'a',
      cloudKitchenMode: false,
    },
  },

  'breakfast-brunch': {
    key: 'breakfast-brunch',
    nameAr: 'الفطور والبرانش · Breakfast & Brunch',
    nameEn: 'Breakfast & Brunch',
    taglineAr: 'إشراقة صباحية نظيفة بألوان الكتان الدافئ والبرتقال المشرق والأخضر الزيتوني.',
    taglineEn: 'Bright morning linen, sunlit terracotta, and olive accents for breakfast menus.',
    tone: 'light',
    recommendedForAr: 'مطاعم الفطور، المخبوزات الصباحية، والبرانش',
    recommendedForEn: 'Breakfast kitchens, bakeries & brunch spots',
    colors: {
      colorPrimary: '#B44E14',
      colorSecondary: '#3F6B4C',
      colorAccent: '#EAB308',
      colorBackground: '#FFFDF7',
      colorSurface: '#FFFFFF',
      colorText: '#1F241D',
      colorMuted: '#636B5E',
      colorBorder: '#ECE4D2',
      menuPage: '#FFFDF7',
      menuCard: '#FFFFFF',
      menuPrice: '#B44E14',
      menuSale: '#DC2626',
    },
    chrome: {
      headerBg: '#FFFDF7',
      headerFg: '#1F241D',
      dockBg: '#FFFFFF',
      dockFg: '#636B5E',
      dockActiveBg: '#B44E14',
      dockActiveFg: '#FFFFFF',
      badgeBg: '#3F6B4C',
      badgeFg: '#FFFFFF',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'regular',
    },
    layout: {
      radiusScale: 'lg',
      imageShape: 'landscape',
      categoryStyle: 'circles',
      cardStyle: 'elevated',
      buttonStyle: 'pill',
      defaultVariant: 'a',
      cloudKitchenMode: false,
    },
  },

  'cloud-kitchen-express': {
    key: 'cloud-kitchen-express',
    nameAr: 'المطبخ السحابي السريع · Cloud Kitchen Express',
    nameEn: 'Cloud Kitchen Express',
    taglineAr: 'مصمم للتوصيل السريع فقط: يبرز تطبيقات التوصيل المعتمدة والأسعار بوضوح دون عناصر الصالة.',
    taglineEn: 'Delivery-first express architecture highlighting delivery channels & fast checkout without dine-in clutter.',
    tone: 'light',
    recommendedForAr: 'بخاري الشلة (Cloud Kitchen)، العلامات الافتراضية ومطابخ التوصيل فقط',
    recommendedForEn: 'Al Shalla Bukhari Cloud Kitchen & delivery-only virtual brands',
    colors: {
      colorPrimary: '#0F766E',
      colorSecondary: '#115E59',
      colorAccent: '#F59E0B',
      colorBackground: '#F4F7F8',
      colorSurface: '#FFFFFF',
      colorText: '#0F172A',
      colorMuted: '#475569',
      colorBorder: '#DCE4E8',
      menuPage: '#F4F7F8',
      menuCard: '#FFFFFF',
      menuPrice: '#0F766E',
      menuSale: '#DC2626',
    },
    chrome: {
      headerBg: '#0F172A',
      headerFg: '#FFFFFF',
      dockBg: '#0F172A',
      dockFg: '#CBD5E1',
      dockActiveBg: '#14B8A6',
      dockActiveFg: '#042F2E',
      badgeBg: '#0F766E',
      badgeFg: '#FFFFFF',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'compact',
    },
    layout: {
      radiusScale: 'md',
      imageShape: 'square',
      categoryStyle: 'pills',
      cardStyle: 'bordered',
      buttonStyle: 'rounded',
      defaultVariant: 'b',
      cloudKitchenMode: true,
    },
  },

  'healthy-organic': {
    key: 'healthy-organic',
    nameAr: 'الصحي والعضوي · Healthy & Organic',
    nameEn: 'Healthy & Organic',
    taglineAr: 'أخضر نباتي نقي يبرز السعرات الحرارية والمكونات ومسببات الحساسية بوضوح.',
    taglineEn: 'Botanical greens and airy light cards that put calories, ingredients, and freshness first.',
    tone: 'light',
    recommendedForAr: 'مطاعم الأكل الصحي، السلطات، البوكي بول، وخطط التغذية',
    recommendedForEn: 'Healthy bowls, salads, organic & nutrition-focused kitchens',
    colors: {
      colorPrimary: '#1E6F50',
      colorSecondary: '#15803D',
      colorAccent: '#65A30D',
      colorBackground: '#F4FAF6',
      colorSurface: '#FFFFFF',
      colorText: '#112A1F',
      colorMuted: '#4B6B5C',
      colorBorder: '#D5E8DC',
      menuPage: '#F4FAF6',
      menuCard: '#FFFFFF',
      menuPrice: '#1E6F50',
      menuSale: '#DC2626',
    },
    chrome: {
      headerBg: '#FFFFFF',
      headerFg: '#112A1F',
      dockBg: '#FFFFFF',
      dockFg: '#4B6B5C',
      dockActiveBg: '#1E6F50',
      dockActiveFg: '#FFFFFF',
      badgeBg: '#1E6F50',
      badgeFg: '#FFFFFF',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'airy',
    },
    layout: {
      radiusScale: 'lg',
      imageShape: 'square',
      categoryStyle: 'circles',
      cardStyle: 'minimal',
      buttonStyle: 'pill',
      defaultVariant: 'a',
      cloudKitchenMode: false,
    },
  },

  'sweet-desserts': {
    key: 'sweet-desserts',
    nameAr: 'الحلويات والمخابز · Sweet & Desserts',
    nameEn: 'Sweet & Desserts',
    taglineAr: 'كريمي وردي ناعم وتوتي راقٍ يبرز صور الكيك والحلويات والآيس كريم.',
    taglineEn: 'Soft rose-cream canvas with berry-plum accents tailored for patisseries & desserts.',
    tone: 'light',
    recommendedForAr: 'محلات الحلويات، المخابز الحرفية، الكيك، والآيس كريم',
    recommendedForEn: 'Patisseries, artisan bakeries, ice cream & dessert shops',
    colors: {
      colorPrimary: '#7C2D52',
      colorSecondary: '#9D174D',
      colorAccent: '#E07A5F',
      colorBackground: '#FFF8F6',
      colorSurface: '#FFFFFF',
      colorText: '#2A1420',
      colorMuted: '#7A5668',
      colorBorder: '#F2DFE4',
      menuPage: '#FFF8F6',
      menuCard: '#FFFFFF',
      menuPrice: '#7C2D52',
      menuSale: '#BE123C',
    },
    chrome: {
      headerBg: '#FFF8F6',
      headerFg: '#2A1420',
      dockBg: '#FFFFFF',
      dockFg: '#7A5668',
      dockActiveBg: '#7C2D52',
      dockActiveFg: '#FFFFFF',
      badgeBg: '#7C2D52',
      badgeFg: '#FFFFFF',
    },
    typography: {
      fontHeading: 'cairo',
      fontBody: 'tajawal',
      textScale: 'md',
      spacing: 'airy',
    },
    layout: {
      radiusScale: 'lg',
      imageShape: 'portrait',
      categoryStyle: 'circles',
      cardStyle: 'elevated',
      buttonStyle: 'pill',
      defaultVariant: 'a',
      cloudKitchenMode: false,
    },
  },
};

export function listNorivaV5Themes(): NorivaV5ThemePreset[] {
  return NORIVA_V5_THEME_KEYS.map((key) => NORIVA_V5_THEMES[key]);
}

export function isNorivaV5ThemeKey(value: unknown): value is NorivaV5ThemeKey {
  return typeof value === 'string' && (NORIVA_V5_THEME_KEYS as readonly string[]).includes(value);
}

export function getNorivaV5Theme(key: unknown): NorivaV5ThemePreset | null {
  return isNorivaV5ThemeKey(key) ? NORIVA_V5_THEMES[key] : null;
}

/**
 * Generates CSS custom properties for an active NORIVA V5 theme preset.
 * When `brandOverrides` are passed (from the restaurant's own stored BrandTheme),
 * active accents & prices honor the restaurant's authentic logo palette while
 * guaranteeing WCAG 2.2 AA contrast (`>= 4.5:1`) on the theme's page/card canvas.
 */
export function norivaThemeCssVars(
  theme: NorivaV5ThemePreset | null,
  brandOverrides?: { colorPrimary?: string | null; colorAccent?: string | null },
): Record<string, string> {
  if (!theme) return {};

  const primary = brandOverrides?.colorPrimary?.trim();
  const useCustomBrandAccent =
    theme.key !== 'arabian-premium' && Boolean(primary && /^#[0-9a-fA-F]{6}$/.test(primary));

  const rawDockActive = useCustomBrandAccent ? primary! : theme.chrome.dockActiveBg;
  const dockActiveBg =
    contrastRatio(readableForeground(rawDockActive), rawDockActive) >= 4.5
      ? rawDockActive
      : theme.chrome.dockActiveBg;
  const dockActiveFg = readableForeground(dockActiveBg);

  const resolvedPrice = useCustomBrandAccent
    ? readableOn(primary!, theme.colors.menuCard, 5.0)
    : theme.colors.menuPrice;

  return {
    '--v5-page': theme.colors.menuPage,
    '--v5-card': theme.colors.menuCard,
    '--v5-price': resolvedPrice,
    '--v5-header-bg': theme.chrome.headerBg,
    '--v5-header-fg': theme.chrome.headerFg,
    '--v5-dock-bg': theme.chrome.dockBg,
    '--v5-dock-fg': theme.chrome.dockFg,
    '--v5-dock-active-bg': dockActiveBg,
    '--v5-dock-active-fg': dockActiveFg,
    '--v5-badge-bg': dockActiveBg,
    '--v5-badge-fg': dockActiveFg,
    '--v5-border': theme.colors.colorBorder,
    '--v5-muted': theme.colors.colorMuted,
    '--v5-surface': theme.colors.colorSurface,
  };
}
