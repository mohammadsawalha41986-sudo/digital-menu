import type { DirectOrderPolicy } from '@/lib/direct-order';
import type { ChoiceGroup } from '../choices';
import type { SectionStyle, DeviceSectionStyles, SectionBannerPosition } from '../section-layout';
import type { WorkingHours } from '@/server/business/hours';
import type { SectionRole } from '@/lib/upsell';
export interface MenuItem {
  planKey?: string;
  id: string;
  nameAr: string;
  nameEn: string;
  categoryId: string;
  /** The role of the dish's section (main, side, drink, dessert, other). Groups suggestions by type. */
  role?: SectionRole;
  price: number;
  calories?: number;
  descriptionAr?: string;
  descriptionEn?: string;
  ingredientsAr?: string;
  ingredientsEn?: string;
  allergens?: string[];
  image?: string;
  /** WebP widths generated on upload, as a srcset; absent for fixtures. */
  imageSrcSet?: string;
  /** Focal point, as CSS object-position. */
  imagePosition?: string;
  /** Additional gallery photo URLs when the dish has multiple uploaded images. */
  gallery?: string[];
  isPopular?: boolean;
  isOffer?: boolean;
  isSpicyOption?: boolean;
  /** Served, but out right now: shown and marked, never orderable. */
  isUnavailable?: boolean;
  /** No price was entered; the dish is listed but cannot be added to an order. */
  noPrice?: boolean;
  /** Dishes the restaurant suggests with this one, by id (item code). */
  pairsWith?: string[];
  /** Marked new by the restaurant. */
  isNew?: boolean;
  tags?: string[];
  /**
   * A live discount: `price` is already the sale price, this is what it was.
   * The same dish object is listed in its section and in the offers section,
   * so the discount can never be applied twice.
   */
  sale?: {
    originalPrice: number;
    percent: number;
    saving: number;
    startsAt?: string;
    endsAt?: string;
    sortOrder: number;
    updatedAt?: string;
  };
  /** The restaurant's choices on this dish: size, rice, extras, swaps. */
  choices?: ChoiceGroup[];
  options?: {
    nameAr: string;
    nameEn: string;
    price: number;
  }[];
  addOns?: {
    id: string;
    nameAr: string;
    nameEn: string;
    price: number;
  }[];
}

export interface MenuCategory {
  planKey?: string;
  id: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  image?: string;
  imagePosition?: string;
  imageSrcSet?: string;
  fallbackImage?: string;
  fallbackImagePosition?: string;
  fallbackImageSrcSet?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  /** How the section lays out its dishes; `auto` when not set. */
  displayStyle?: SectionStyle;
  deviceStyles?: DeviceSectionStyles;
  sectionBanner?: { image: string; srcSet?: string; altAr: string; altEn: string; position: SectionBannerPosition };
}

export interface RestaurantInfo {
  nameAr: string;
  nameEn: string;
  sloganAr: string;
  sloganEn: string;
  phone: string;
  phoneFormatted: string;
  whatsappNumber: string;
  /**
   * Delivery by distance. Fees are decimal amounts in the restaurant's currency,
   * like every other price in the cart. No zones: the restaurant confirms the fee.
   */
  delivery: { directOrder?: DirectOrderPolicy | null; origin: { lat: number; lng: number } | null; zones: { maxKm: number; fee: number; nameAr?: string; nameEn?: string }[] };
  /** The restaurant collects sign-ups for its offers: the sign-up card and the cart's opt-in box. */
  offersSignup: boolean;
  addressAr: string;
  addressEn: string;
  landmarkAr: string;
  landmarkEn: string;
  city: string;
  rating: number;
  reviewCount: number;
  googleMapsUrl: string;
  openingHoursAr: string;
  openingHoursEn: string;
  serviceOptionsAr: string[];
  serviceOptionsEn: string[];
  /** ISO currency code; prices and the order message use it. */
  currency: string;
  /** Weekly hours, when the restaurant published them. */
  workingHours?: WorkingHours | null;
  /** Social profiles the restaurant entered, in display order. */
  socials?: { key: SocialKey; url: string }[];
}

export type SocialKey = 'instagram' | 'tiktok' | 'facebook' | 'youtube' | 'linkedin' | 'website';

export const RESTAURANT_INFO: RestaurantInfo = {
  nameAr: 'مطعم صباح الليل',
  nameEn: 'Sabah El Lail Restaurant',
  sloganAr: 'شاورما • بروستد • مشويات • بيتزا • عصائر طازجة',
  sloganEn: 'Shawarma • Broasted • Charcoal BBQ • Pizza • Fresh Juices',
  phone: '0580060067',
  phoneFormatted: '058 006 0067',
  whatsappNumber: '966580060067',
  delivery: { origin: null, zones: [] },
  offersSignup: false,
  addressAr: 'حي الصحافة، شمال الرياض، المملكة العربية السعودية',
  addressEn: 'Al-Sahafa District, North Riyadh, Saudi Arabia',
  landmarkAr: 'بالقرب من طريق أنس بن مالك وطريق الملك فهد',
  landmarkEn: 'Near Anas Ibn Malik Rd & King Fahd Rd',
  city: 'الرياض',
  rating: 4.8,
  reviewCount: 1348,
  googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=%D9%85%D8%B7%D8%B9%D9%85+%D8%B5%D8%A8%D8%A7%D8%AD+%D8%A7%D9%84%D9%84%D9%8A%D9%84+%D8%AD%D9%8A+%D8%A7%D9%84%D8%B5%D8%AD%D8%A7%D9%81%D8%A9+%D8%A7%D9%84%D8%B1%D9%8A%D8%A7%D8%B6',
  openingHoursAr: 'يومياً: 12:00 ظهراً - 03:00 فجراً',
  openingHoursEn: 'Daily: 12:00 PM - 03:00 AM',
  serviceOptionsAr: ['طعام سفري', 'توصيل عبر واتساب', 'جلسات أفراد وعائلات', 'دفع مدى وApple Pay'],
  serviceOptionsEn: ['Takeaway', 'WhatsApp Delivery', 'Dine-in Seating', 'Mada & Apple Pay Accepted'],
  currency: 'SAR',
};

export const MENU_CATEGORIES: MenuCategory[] = [
  {
    id: 'combos',
    nameAr: 'عروض الكومبو والتوفير',
    nameEn: 'Combos & Special Deals',
    icon: 'Sparkles',
    image: '/sabah/assets/menu/combo_qarmsha.png',
    descriptionAr: 'وجبات كومبو متكاملة وموفرة مع بطاطس ومشروب كينزا المنعش',
    descriptionEn: 'Value combo meals with crispy fries and Kinza drink',
  },
  {
    id: 'shawarma',
    nameAr: 'الشاورما',
    nameEn: 'Shawarma',
    icon: 'Flame',
    image: '/sabah/assets/menu/dish_shawarma.png',
    descriptionAr: 'شاورما بالخبز الصاج والتركي وخلطة صباح الليل السرية',
    descriptionEn: 'Freshly carved tender shawarma prepared to perfection',
  },
  {
    id: 'broasted',
    nameAr: 'البروستد والتندر',
    nameEn: 'Broasted & Tenders',
    icon: 'Drumstick',
    image: '/sabah/assets/menu/feature_broasted.png',
    descriptionAr: 'دجاج مقلي مقرمش ذهبي مع خلطة صباح الليل الخاصة والثومية',
    descriptionEn: 'Golden crispy fried broasted chicken with secret seasoning',
  },
  {
    id: 'grills',
    nameAr: 'المشويات على الفحم',
    nameEn: 'Charcoal BBQ Grills',
    icon: 'Beef',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    descriptionAr: 'مشاوي لحم ودجاج طازجة مشوية على الفحم مع الخبز والمقبلات',
    descriptionEn: 'Fresh succulent meats grilled over natural wood charcoal',
  },
  {
    id: 'sandwiches',
    nameAr: 'ساندويشات المشاوي',
    nameEn: 'Grilled Sandwiches',
    icon: 'Sandwich',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    descriptionAr: 'ساندويشات كباب، شيش طاووق، وأوصال مشوية طازجة',
    descriptionEn: 'Freshly grilled skewers wrapped in artisan warm bread',
  },
  {
    id: 'burgers',
    nameAr: 'البرجر والساندويتشات',
    nameEn: 'Burgers & Sandwiches',
    icon: 'Utensils',
    image: '/sabah/assets/menu/dish_burger.png',
    descriptionAr: 'برجر لحم بقري صافي وبرجر دجاج مقرمش وزنجر حار',
    descriptionEn: 'Juicy gourmet beef and crispy chicken burgers',
  },
  {
    id: 'pizza',
    nameAr: 'البيتزا',
    nameEn: 'Pizza',
    icon: 'Pizza',
    image: '/sabah/assets/menu/dish_pizza.png',
    descriptionAr: 'بيتزا إيطالية بعجينة طازجة وجبنة موزاريلا غنية',
    descriptionEn: 'Stone-baked pizza with rich melted mozzarella and toppings',
  },
  {
    id: 'potatoes',
    nameAr: 'البطاطس والمقالي',
    nameEn: 'Potatoes & Sides',
    icon: 'Layers',
    image: '/sabah/assets/menu/dish_potato.png',
    descriptionAr: 'بطاطس مقلية مقرمشة، بالجبنة، ودجاج مع البطاطس وأصابع موزاريلا',
    descriptionEn: 'Golden french fries, cheese fries, and crispy mozzarella sticks',
  },
  {
    id: 'appetizers',
    nameAr: 'المقبلات والسلطات',
    nameEn: 'Appetizers & Salads',
    icon: 'Salad',
    image: '/sabah/assets/menu/dish_appetizer.png',
    descriptionAr: 'مقبلات شامية طازجة: حمص، متبل، بابا غنوج، فتوش، تبولة، ورق عنب',
    descriptionEn: 'Authentic Levantine dips, salads, and stuffed vine leaves',
  },
  {
    id: 'juices',
    nameAr: 'العصائر الطبيعية',
    nameEn: 'Fresh Juices',
    icon: 'Wine',
    image: '/sabah/assets/menu/dish_juices.png',
    descriptionAr: 'عصائر فواكه طبيعية 100% طازجة تحضر عند الطلب',
    descriptionEn: '100% fresh natural fruit juices made on order',
  },
  {
    id: 'beverages',
    nameAr: 'المشروبات والإضافات',
    nameEn: 'Beverages & Extras',
    icon: 'Coffee',
    descriptionAr: 'مشروبات باردة منعشة وإضافات الثومية والحمص',
    descriptionEn: 'Refreshing drinks and signature extra sauces',
  },
];

export const MENU_ITEMS: MenuItem[] = [
  // COMBOS & OFFERS (Page 2)
  {
    id: 'combo-chicken-burger',
    categoryId: 'combos',
    nameAr: 'برجر دجاج كومبو',
    nameEn: 'Chicken Burger Combo',
    price: 19.00,
    calories: 780,
    descriptionAr: 'برجر دجاج مقرمش شهي + بطاطا مقلية مقرمشة + مشروب كينزا بارد',
    descriptionEn: 'Crispy chicken burger + golden french fries + refreshing Kinza drink',
    image: '/sabah/assets/menu/combo_chicken.png',
    isPopular: true,
    isOffer: true,
  },
  {
    id: 'combo-qarmsha',
    categoryId: 'combos',
    nameAr: 'وجبة القرمشة كومبو',
    nameEn: 'Alqarmsha Crispy Combo',
    price: 21.00,
    calories: 890,
    descriptionAr: 'قطع بروستد ذهبية مقرمشة + بطاطا + مشروب كينزا + صوص ثوم',
    descriptionEn: 'Golden crispy broasted chicken + fries + Kinza drink + garlic sauce',
    image: '/sabah/assets/menu/combo_qarmsha.png',
    isPopular: true,
    isOffer: true,
    isSpicyOption: true,
  },
  {
    id: 'combo-beef-burger',
    categoryId: 'combos',
    nameAr: 'برجر لحم كومبو',
    nameEn: 'Beef Burger Combo',
    price: 21.00,
    calories: 850,
    descriptionAr: 'برجر لحم بقري مشوي غني + بطاطا مقلية + مشروب كينزا منعش',
    descriptionEn: 'Grilled beef patty burger + golden fries + Kinza drink',
    image: '/sabah/assets/menu/combo_beef.png',
    isPopular: true,
    isOffer: true,
  },
  {
    id: 'combo-shawarma',
    categoryId: 'combos',
    nameAr: 'شاورما كومبو',
    nameEn: 'Shawarma Combo',
    price: 20.00,
    calories: 880,
    descriptionAr: 'شاورما عربي مقطعة + بطاطا مقلية + مشروب كينزا + ثومية ومخلل',
    descriptionEn: 'Sliced Arabic shawarma bites + french fries + Kinza drink + garlic sauce',
    image: '/sabah/assets/menu/combo_shawarma.png',
    isPopular: true,
    isOffer: true,
  },
  {
    id: 'combo-tassbera',
    categoryId: 'combos',
    nameAr: 'تصبيرة كومبو (2 شاورما)',
    nameEn: 'Tassbera Combo (2 Shawarma)',
    price: 14.99,
    calories: 620,
    descriptionAr: '2 ساندويتش شاورما صغار + بطاطا مقلية + مشروب كينزا',
    descriptionEn: '2 small shawarma sandwiches + french fries + Kinza drink',
    image: '/sabah/assets/menu/combo_shawarma.png',
    isOffer: true,
  },
  {
    id: 'combo-alshabaan',
    categoryId: 'combos',
    nameAr: 'وجبة الشبعان كومبو (3 شاورما)',
    nameEn: 'Alshabaan Combo (3 Shawarma)',
    price: 19.00,
    calories: 950,
    descriptionAr: '3 ساندويتش شاورما صغار + بطاطا مقلية + مشروب كينزا مشبع ولذيذ',
    descriptionEn: '3 small shawarma sandwiches + french fries + Kinza drink',
    image: '/sabah/assets/menu/combo_shawarma.png',
    isPopular: true,
    isOffer: true,
  },
  {
    id: 'combo-family-broasted',
    categoryId: 'combos',
    nameAr: 'بروستد عائلي التوفير (8 قطع)',
    nameEn: 'Family Broasted Meal (8 Pieces)',
    price: 43.00,
    calories: 2100,
    descriptionAr: '8 قطع دجاج بروستد مقرمش + كولا حجم عائلي 1 لتر + بطاطا مقلية كبيرة + صوصات ثوم',
    descriptionEn: '8 pcs crispy broasted chicken + 1L Cola + large french fries + garlic sauces',
    image: '/sabah/assets/menu/combo_family.png',
    isPopular: true,
    isOffer: true,
    isSpicyOption: true,
  },
  {
    id: 'combo-shish',
    categoryId: 'combos',
    nameAr: 'الشيش كومبو',
    nameEn: 'Shish Tawooq Combo',
    price: 31.99,
    calories: 720,
    descriptionAr: 'أسياخ شيش طاووق مشوية طازجة + بطاطا مقلية + كينزا + خبز وثومية',
    descriptionEn: 'Fresh grilled shish tawooq skewers + french fries + Kinza + bread and garlic dip',
    image: '/sabah/assets/menu/combo_shish.png',
    isPopular: true,
    isOffer: true,
  },
  {
    id: 'combo-mosahab',
    categoryId: 'combos',
    nameAr: 'وجبة المسحب الشهية',
    nameEn: 'Almosahab Chicken Meal',
    price: 26.00,
    calories: 820,
    descriptionAr: 'نصف دجاج مسحب متبل مع بطاطا مقرمشة وحمص وسلطة طازجة ومشروب كينزا',
    descriptionEn: '1/2 boneless mosahab chicken with fries, hummus, salad, and Kinza',
    image: '/sabah/assets/menu/combo_mosahab.png',
    isPopular: true,
    isOffer: true,
  },

  // SHAWARMA (Page 1)
  {
    id: 'shawarma-small',
    categoryId: 'shawarma',
    nameAr: 'شاورما صغيرة',
    nameEn: 'Shawarma Small',
    price: 6.00,
    calories: 250,
    descriptionAr: 'ساندويتش شاورما دجاج متبل مع الثومية والمخلل بخبز الصاج أو الصامولي',
    descriptionEn: 'Classic tender shawarma sandwich with garlic dip and pickles',
    image: '/sabah/assets/menu/dish_shawarma.png',
    isPopular: true,
    isSpicyOption: true,
  },
  {
    id: 'shawarma-sarookh',
    categoryId: 'shawarma',
    nameAr: 'شاورما صاروخ',
    nameEn: 'Shawarma Sarookh (Large)',
    price: 12.00,
    calories: 450,
    descriptionAr: 'شاورما حجم كبير وممتلئ بخبز الصاج اللذيذ والمقرمش مع خلطة صباح الليل',
    descriptionEn: 'Large supersized shawarma roll packed with spiced meat and garlic',
    image: '/sabah/assets/menu/dish_shawarma.png',
    isPopular: true,
    isSpicyOption: true,
  },
  {
    id: 'shawarma-arabic',
    categoryId: 'shawarma',
    nameAr: 'شاورما عربي',
    nameEn: 'Arabic Shawarma Plate',
    price: 19.00,
    calories: 800,
    descriptionAr: 'شاورما مقطعة رولات مع بطاطس مقلية وصوص ثوم أصلي ومخلل وشطة',
    descriptionEn: 'Sliced shawarma rolls served with crispy fries, garlic paste, and pickles',
    image: '/sabah/assets/menu/dish_shawarma.png',
    isPopular: true,
    isSpicyOption: true,
  },
  {
    id: 'shawarma-plate',
    categoryId: 'shawarma',
    nameAr: 'صحن شاورما صباح الليل',
    nameEn: 'Plate Shawarma',
    price: 25.00,
    calories: 650,
    descriptionAr: 'صحن غني بشرائح الشاورما بدون خبز مع البطاطس المقلية والخبز الساخن والثومية',
    descriptionEn: 'Generous platter of tender shawarma meat with fries and garlic dip',
    image: '/sabah/assets/menu/dish_shawarma.png',
    isPopular: true,
  },
  {
    id: 'shawarma-turkish',
    categoryId: 'shawarma',
    nameAr: 'شاورما تركي',
    nameEn: 'Turkish Shawarma',
    price: 16.00,
    calories: 750,
    descriptionAr: 'شاورما بالخبز التركي المميز المحمص مع الصوصات والخلطة الخاصة',
    descriptionEn: 'Turkish artisan bread toasted with succulent shawarma and sauce',
    image: '/sabah/assets/menu/dish_shawarma.png',
    isSpicyOption: true,
  },
  {
    id: 'shawarma-burger',
    categoryId: 'shawarma',
    nameAr: 'شاورما برجر',
    nameEn: 'Shawarma Burger',
    price: 15.00,
    calories: 460,
    descriptionAr: 'ابتكار صباح الليل: شاورما غنية داخل خبز البرجر الطري مع الجبن والثومية',
    descriptionEn: 'Shawarma served inside a brioche burger bun with sauces',
    image: '/sabah/assets/menu/dish_burger.png',
  },
  {
    id: 'shawarma-istanbuli',
    categoryId: 'shawarma',
    nameAr: 'شاورما اسطنبولي',
    nameEn: 'Istanbuli Shawarma',
    price: 14.00,
    calories: 560,
    descriptionAr: 'شاورما على الطريقة الإسطنبولية مع دبس الرمان والصوص التركي الحار',
    descriptionEn: 'Istanbuli recipe shawarma with pomegranate molasses and spices',
    image: '/sabah/assets/menu/dish_shawarma.png',
    isSpicyOption: true,
  },

  // BROASTED (Page 1)
  {
    id: 'broasted-regular-spicy',
    categoryId: 'broasted',
    nameAr: 'وجبة بروستد صباح الليل (عادي / حار)',
    nameEn: 'Broasted Chicken (Normal / Spicy)',
    price: 20.00,
    calories: 250,
    descriptionAr: 'قطع دجاج بروستد متبلة مقلية مقرمشة مع البطاطس والخبز والثومية والمخلل',
    descriptionEn: 'Signature crispy golden fried chicken with fries, bread, and garlic sauce',
    image: '/sabah/assets/menu/feature_broasted.png',
    isPopular: true,
    isSpicyOption: true,
  },
  {
    id: 'tender-fried',
    categoryId: 'broasted',
    nameAr: 'تيندر دجاج مقلي (عادي / حار)',
    nameEn: 'Tender Fried Chicken (Normal / Spicy)',
    price: 19.00,
    calories: 450,
    descriptionAr: 'أصابع ستربس دجاج فيليه طازجة بدون عظم مقرمشة ولذيذة مع صوص الثوم',
    descriptionEn: 'Crispy boneless chicken tender strips served with fries and dip',
    image: '/sabah/assets/menu/dish_broasted_cut.png',
    isPopular: true,
    isSpicyOption: true,
  },
  {
    id: 'chicken-wings-6',
    categoryId: 'broasted',
    nameAr: 'أجنحة دجاج مقرمشة (6 قطع)',
    nameEn: 'Chicken Wings (6 Pieces)',
    price: 16.00,
    calories: 800,
    descriptionAr: '6 قطع من أجنحة الدجاج المتبلة والمقلية بعناية فائقة مع صوص التغميس',
    descriptionEn: '6 pieces of golden crispy seasoned chicken wings with dip',
    image: '/sabah/assets/menu/dish_broasted_cut.png',
    isSpicyOption: true,
  },

  // BURGERS (Page 1)
  {
    id: 'beef-burger',
    categoryId: 'burgers',
    nameAr: 'برجر لحم بقري',
    nameEn: 'Beef Burger',
    price: 15.00,
    calories: 450,
    descriptionAr: 'شريحة لحم بقري مشوية مع الخس والطماطم وصوص البرجر المميز',
    descriptionEn: 'Grilled 100% beef patty with fresh lettuce, tomatoes, and house burger sauce',
    image: '/sabah/assets/menu/dish_burger.png',
    isPopular: true,
  },
  {
    id: 'double-beef-burger',
    categoryId: 'burgers',
    nameAr: 'برجر لحم دبل',
    nameEn: 'Double Beef Burger',
    price: 21.00,
    calories: 700,
    descriptionAr: 'شريحتان من اللحم البقري المشوي مع الجبن والخضار الطازجة والصوص الغني',
    descriptionEn: 'Two juicy grilled beef patties layered with melted cheese and toppings',
    image: '/sabah/assets/menu/combo_beef.png',
    isPopular: true,
  },
  {
    id: 'chicken-burger',
    categoryId: 'burgers',
    nameAr: 'برجر دجاج',
    nameEn: 'Chicken Burger',
    price: 14.00,
    calories: 400,
    descriptionAr: 'برجر دجاج مقرمش ذهبي مع الخس والمايونيز والخبز الطري',
    descriptionEn: 'Crispy fried chicken breast burger with crunchy lettuce and mayonnaise',
    image: '/sabah/assets/menu/dish_burger.png',
  },
  {
    id: 'zinger-sandwich',
    categoryId: 'burgers',
    nameAr: 'ساندويتش زنجر حار',
    nameEn: 'Zinger Sandwich',
    price: 14.00,
    calories: 600,
    descriptionAr: 'دجاج زنجر حار ومقرمش مع الجبن والخس وصوص حار لا يقاوم',
    descriptionEn: 'Spicy crispy zinger chicken fillet sandwich with special spicy mayo',
    image: '/sabah/assets/menu/dish_burger.png',
    isPopular: true,
    isSpicyOption: true,
  },

  // POTATOES & SIDES (Page 1)
  {
    id: 'potato-cheese',
    categoryId: 'potatoes',
    nameAr: 'بطاطس بالجبنة الشيدر',
    nameEn: 'Potato With Cheese',
    price: 12.00,
    calories: 350,
    descriptionAr: 'أصابع بطاطس مقلية ذهبية مغطاة بصوص الجبن الشيدر الذائب والساخن',
    descriptionEn: 'Crispy golden fries smothered in warm velvety cheddar cheese sauce',
    image: '/sabah/assets/menu/dish_potato.png',
    isPopular: true,
  },
  {
    id: 'french-fries',
    categoryId: 'potatoes',
    nameAr: 'بطاطس مقلية',
    nameEn: 'French Fries',
    price: 7.00,
    calories: 300,
    descriptionAr: 'بطاطس مقلية مقرمشة وطازجة مع رشة بهارات صباح الليل الشهية',
    descriptionEn: 'Classic golden crispy salted french fries',
    image: '/sabah/assets/menu/dish_potato.png',
  },
  {
    id: 'chicken-potato',
    categoryId: 'potatoes',
    nameAr: 'دجاج مع البطاطس',
    nameEn: 'Chicken with Potato',
    price: 18.00,
    calories: 400,
    descriptionAr: 'قطع دجاج متبلة ومحمرة مع البطاطس المقرمشة والصوص المميز',
    descriptionEn: 'Seasoned tender chicken chunks layered over crispy french fries',
    image: '/sabah/assets/menu/dish_potato.png',
  },
  {
    id: 'mozzarella-sticks',
    categoryId: 'potatoes',
    nameAr: 'أصابع موزاريلا مقلية',
    nameEn: 'Mozzarella Sticks',
    price: 16.00,
    calories: 600,
    descriptionAr: 'أصابع جبنة موزاريلا مقرمشة من الخارج وذائبة ومطاطية من الداخل',
    descriptionEn: 'Deep-fried golden battered mozzarella sticks with stringy melted cheese',
    image: '/sabah/assets/menu/dish_potato.png',
  },

  // APPETIZERS (Page 1)
  {
    id: 'hummus',
    categoryId: 'appetizers',
    nameAr: 'حمص صباح الليل بزيت الزيتون',
    nameEn: 'Hummus with Olive Oil',
    price: 10.00,
    calories: 250,
    descriptionAr: 'حمص ناعم محضر يومياً من أجود أنواع الحمص والطحينة وزيت الزيتون البكر',
    descriptionEn: 'Creamy smooth blended chickpeas with tahini and virgin olive oil',
    image: '/sabah/assets/menu/dish_appetizer.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 20.00 },
    ],
  },
  {
    id: 'mutabbal',
    categoryId: 'appetizers',
    nameAr: 'متبل باذنجان مشوي',
    nameEn: 'Mutabbal (Eggplant Dip)',
    price: 10.00,
    calories: 180,
    descriptionAr: 'باذنجان مشوي على الفحم ومهروس مع الطحينة والثوم وزيت الزيتون',
    descriptionEn: 'Charcoal smoked roasted eggplant dip with tahini and garlic',
    image: '/sabah/assets/menu/dish_appetizer.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 20.00 },
    ],
  },
  {
    id: 'baba-ghanoush',
    categoryId: 'appetizers',
    nameAr: 'بابا غنوج',
    nameEn: 'Baba Ghanoush',
    price: 10.00,
    calories: 120,
    descriptionAr: 'باذنجان مشوي مع الفلفل الملون والبقدونس وزيت الزيتون ودبس الرمان',
    descriptionEn: 'Smoked eggplant tossed with diced peppers, parsley, and pomegranate syrup',
    image: '/sabah/assets/menu/dish_appetizer.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 20.00 },
    ],
  },
  {
    id: 'muhammara',
    categoryId: 'appetizers',
    nameAr: 'محمرة بالجوز',
    nameEn: 'Muhammara with Walnuts',
    price: 10.00,
    calories: 250,
    descriptionAr: 'خلطة الفلفل الأحمر المحمص مع الجوز ودبس الرمان وزيت الزيتون',
    descriptionEn: 'Spicy roasted red pepper dip with crushed walnuts and pomegranate',
    image: '/sabah/assets/menu/dish_appetizer.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 20.00 },
    ],
  },
  {
    id: 'tabbouleh',
    categoryId: 'appetizers',
    nameAr: 'تبولة لبنانية طازجة',
    nameEn: 'Fresh Lebanese Tabbouleh',
    price: 10.00,
    calories: 120,
    descriptionAr: 'بقدونس مفروم طازج مع البرغل والطماطم والنعناع وزيت الزيتون والليمون',
    descriptionEn: 'Finely chopped fresh parsley salad with bulgur, tomatoes, and lemon',
    image: '/sabah/assets/menu/dish_appetizer.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 20.00 },
    ],
  },
  {
    id: 'fattoush',
    categoryId: 'appetizers',
    nameAr: 'فتوش بالرمان والخبز المحمص',
    nameEn: 'Fattoush Salad with Crispy Bread',
    price: 10.00,
    calories: 150,
    descriptionAr: 'خضار مشكلة طازجة مع الخبز المقرمش والسماق وتتبيلة دبس الرمان الشهيرة',
    descriptionEn: 'Crisp garden vegetable salad with toasted pita chips, sumac, and pomegranate dressing',
    image: '/sabah/assets/menu/dish_appetizer.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 20.00 },
    ],
  },
  {
    id: 'vine-leaves',
    categoryId: 'appetizers',
    nameAr: 'ورق عنب يلانجي',
    nameEn: 'Stuffed Vine Leaves',
    price: 10.00,
    calories: 200,
    descriptionAr: 'حبات ورق عنب محشوة بالأرز والخضار وزيت الزيتون والليمون الحامض',
    descriptionEn: 'Tender rolled vine leaves stuffed with savory seasoned rice and lemon',
    image: '/sabah/assets/menu/dish_appetizer.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 20.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 30.00 },
    ],
  },
  {
    id: 'mix-appetizers',
    categoryId: 'appetizers',
    nameAr: 'صحن مقبلات مشكلة صباح الليل',
    nameEn: 'Mix Appetizers Platter',
    price: 18.00,
    calories: 300,
    descriptionAr: 'تشكيلة مختارة من الحمص، المتبل، بابا غنوج، التبولة، وورق العنب مع الخبز الساخن',
    descriptionEn: 'Sampler platter of hummus, mutabbal, baba ghanoush, tabbouleh, and vine leaves',
    image: '/sabah/assets/menu/dish_appetizer.png',
    isPopular: true,
  },

  // BBQ GRILLS (Page 2)
  {
    id: '1kg-mix-grill-meat',
    categoryId: 'grills',
    nameAr: '1 ك مشاوي لحم',
    nameEn: '1KG Mix Grill Meat',
    price: 140.00,
    calories: 2500,
    descriptionAr: 'كيلو كامل من كباب اللحم والأوصال المشوية على الفحم مع الخبز والبصل والسماق',
    descriptionEn: '1KG of charcoal grilled meat kebab skewers and lamb tikka with bread and garnish',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
  },
  {
    id: '1kg-mix-grill',
    categoryId: 'grills',
    nameAr: '1 ك مشاوي مشكلة (لحم ودجاج)',
    nameEn: '1KG Mix Grill (Meat & Chicken)',
    price: 130.00,
    calories: 2300,
    descriptionAr: 'كيلو مشكل من كباب اللحم، كباب الدجاج، الشيش طاووق، والأوصال مع صوص الثوم',
    descriptionEn: '1KG platter combining meat kebab, chicken kebab, shish tawooq, and meat chunks',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
  },
  {
    id: '1kg-mix-grill-chicken',
    categoryId: 'grills',
    nameAr: '1 ك مشاوي دجاج',
    nameEn: '1KG Mix Grill Chicken',
    price: 119.00,
    calories: 2000,
    descriptionAr: 'كيلو كامل من كباب الدجاج والشيش طاووق المتبل مشوي على الفحم',
    descriptionEn: '1KG of grilled chicken kebab and juicy shish tawooq skewers with garlic',
    image: '/sabah/assets/menu/dish_sandwiches.png',
  },
  {
    id: 'half-kg-mix-grill',
    categoryId: 'grills',
    nameAr: 'نصف كيلو مشاوي مشكل',
    nameEn: '1/2 KG Mix Grill',
    price: 65.00,
    calories: 1150,
    descriptionAr: 'نصف كيلو مشكل من أطيب أسياخ المشاوي على الفحم',
    descriptionEn: 'Half kilogram assorted grilled skewers with grilled veggies and bread',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
  },
  {
    id: 'single-mix-bbq',
    categoryId: 'grills',
    nameAr: 'نفر مشاوي مشكلة',
    nameEn: 'Mix BBQ Plate (Single)',
    price: 38.00,
    calories: 650,
    descriptionAr: 'وجبة نفر مشويات مشكلة: كباب لحم، كباب دجاج، شيش طاووق مع الخبز والبطاطا',
    descriptionEn: 'Individual mix grill plate featuring meat kebab, chicken kebab, and shish tawooq',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
  },
  {
    id: 'single-ausal-lahem',
    categoryId: 'grills',
    nameAr: 'نفر أوصال لحم',
    nameEn: 'Ausal Lahem Plate (Lamb Tikka)',
    price: 38.00,
    calories: 480,
    descriptionAr: 'قطع لحم غنم طرية متبلة ومشوية على الجمر مع البصل المشوي والطماطم',
    descriptionEn: 'Tender cubed lamb skewers charcoal grilled to perfection',
    image: '/sabah/assets/menu/dish_sandwiches.png',
  },
  {
    id: 'single-shishtawook',
    categoryId: 'grills',
    nameAr: 'نفر شيش طاووق',
    nameEn: 'Shishtawook Plate',
    price: 30.00,
    calories: 380,
    descriptionAr: 'قطع صدور دجاج متبلة بخلطة الليمون والزبادي والبهارات التركية مع الثومية',
    descriptionEn: 'Marinated tender chicken breast cubes grilled on skewers with garlic paste',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
  },
  {
    id: 'single-kebab-meat',
    categoryId: 'grills',
    nameAr: 'نفر كباب لحم',
    nameEn: 'Kebab Meat Plate',
    price: 30.00,
    calories: 450,
    descriptionAr: 'كباب لحم بقري وغنم مفروم مع البقدونس والتوابل على الفحم',
    descriptionEn: 'Ground meat skewers blended with fresh herbs and grilled over charcoal',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
  },
  {
    id: 'single-kebab-chicken',
    categoryId: 'grills',
    nameAr: 'نفر كباب دجاج',
    nameEn: 'Kebab Chicken Plate',
    price: 30.00,
    calories: 350,
    descriptionAr: 'كباب دجاج مفروم متبل بالثوم والتوابل ومشوي على الفحم',
    descriptionEn: 'Seasoned minced chicken skewers grilled over fragrant coals',
    image: '/sabah/assets/menu/dish_sandwiches.png',
  },
  {
    id: 'chicken-wings-grill-6',
    categoryId: 'grills',
    nameAr: 'أجنحة دجاج مشوية على الفحم (6 قطع)',
    nameEn: 'Grilled Chicken Wings (6 Pieces)',
    price: 18.00,
    calories: 600,
    descriptionAr: '6 قطع أجنحة دجاج متبلة بالليمون والبهارات ومشوية على الفحم بنكهة الشواء',
    descriptionEn: '6 pieces of charcoal grilled chicken wings with barbecue aroma',
    image: '/sabah/assets/menu/dish_sandwiches.png',
  },
  {
    id: 'half-bbq-chicken',
    categoryId: 'grills',
    nameAr: '1/2 دجاجة مشوية على الفحم',
    nameEn: '1/2 Charcoal BBQ Chicken',
    price: 22.00,
    calories: 700,
    descriptionAr: 'نصف دجاجة طازجة متبلة بالبهارات الخاصة ومشوية على الجمر مع الثوم والخبز',
    descriptionEn: 'Half tender fresh chicken grilled on hot charcoal served with flatbread',
    image: '/sabah/assets/menu/dish_sandwiches.png',
  },
  {
    id: 'half-boneless-chicken',
    categoryId: 'grills',
    nameAr: '1/2 دجاجة بدون عظم مشوية',
    nameEn: '1/2 Boneless Grilled Chicken',
    price: 26.00,
    calories: 550,
    descriptionAr: 'نصف دجاجة مسحبة بدون عظم مشوية على الفحم سهلة التناول وشهية للغاية',
    descriptionEn: 'Boneless grilled half chicken cooked succulent over fire',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
  },

  // SANDWICHES (Page 2)
  {
    id: 'sand-shishtawook',
    categoryId: 'sandwiches',
    nameAr: 'ساندويش شيش طاووق',
    nameEn: 'Shishtawook Sandwich',
    price: 8.00,
    calories: 450,
    descriptionAr: 'شيش طاووق مشوي مع الثومية والبطاطس والمخلل بالخبز الطازج',
    descriptionEn: 'Grilled chicken shish tawooq wrapped with garlic dip and pickles',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 8.00 },
      { nameAr: 'صاروخ (كبير)', nameEn: 'Sarookh (Large)', price: 15.00 },
    ],
  },
  {
    id: 'sand-kebab-meat',
    categoryId: 'sandwiches',
    nameAr: 'ساندويش كباب لحم',
    nameEn: 'Kebab Meat Sandwich',
    price: 9.00,
    calories: 700,
    descriptionAr: 'كباب لحم مشوي على الفحم مع الطحينة والبقدونس والبصل والسماق',
    descriptionEn: 'Charcoal grilled meat kebab with tahini, parsley, and sumac onions',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 9.00 },
      { nameAr: 'صاروخ (كبير)', nameEn: 'Sarookh (Large)', price: 15.00 },
    ],
  },
  {
    id: 'sand-ausal-meat',
    categoryId: 'sandwiches',
    nameAr: 'ساندويش أوصال لحم',
    nameEn: 'Ausal Meat Sandwich',
    price: 9.00,
    calories: 400,
    descriptionAr: 'أوصال لحم طرية مشوية مع الحمص والبصل والسماق بالخبز العربي',
    descriptionEn: 'Tender grilled lamb tikka chunks wrapped in fresh bread',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 9.00 },
      { nameAr: 'صاروخ (كبير)', nameEn: 'Sarookh (Large)', price: 15.00 },
    ],
  },
  {
    id: 'sand-kebab-chicken',
    categoryId: 'sandwiches',
    nameAr: 'ساندويش كباب دجاج',
    nameEn: 'Kebab Chicken Sandwich',
    price: 8.00,
    calories: 600,
    descriptionAr: 'كباب دجاج مشوي على الفحم مع صوص الثوم والبطاطس والمخلل',
    descriptionEn: 'Grilled chicken kebab wrap with garlic paste and crunchy pickles',
    image: '/sabah/assets/menu/dish_sandwiches.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 8.00 },
      { nameAr: 'صاروخ (كبير)', nameEn: 'Sarookh (Large)', price: 15.00 },
    ],
  },

  // PIZZA (Page 2)
  {
    id: 'pizza-margherita',
    categoryId: 'pizza',
    nameAr: 'بيتزا مارغريتا',
    nameEn: 'Margherita Pizza',
    price: 15.00,
    calories: 550,
    descriptionAr: 'صلصة طماطم إيطالية مع جبنة الموزاريلا الفاخرة ورشة الأوريجانو',
    descriptionEn: 'Classic Italian tomato sauce, rich mozzarella, and oregano',
    image: '/sabah/assets/menu/dish_pizza.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 15.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 25.00 },
    ],
  },
  {
    id: 'pizza-aish-albulbul',
    categoryId: 'pizza',
    nameAr: 'بيتزا عش البلبل باللبنة والعسل',
    nameEn: 'Aish Al-Bulbul Pizza',
    price: 15.00,
    calories: 650,
    descriptionAr: 'عجينة رقيقة مغطاة باللبنة الطازجة وجبنة الموزاريلا ومقطرة بالعسل الطبيعي',
    descriptionEn: 'Artisan dough topped with fresh labneh, melted mozzarella, and pure honey',
    image: '/sabah/assets/menu/dish_pizza.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 15.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 25.00 },
    ],
  },
  {
    id: 'pizza-vegetable',
    categoryId: 'pizza',
    nameAr: 'بيتزا خضار',
    nameEn: 'Vegetable Pizza',
    price: 15.00,
    calories: 600,
    descriptionAr: 'فلفل رومي، زيتون أسود، فطر طازج، بصل وطماطم مع جبن الموزاريلا',
    descriptionEn: 'Bell peppers, black olives, fresh mushrooms, onions, and melted cheese',
    image: '/sabah/assets/menu/dish_pizza.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 15.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 25.00 },
    ],
  },
  {
    id: 'pizza-pepperoni',
    categoryId: 'pizza',
    nameAr: 'بيتزا بيبيروني',
    nameEn: 'Pepperoni Pizza',
    price: 18.00,
    calories: 750,
    descriptionAr: 'شرائح بيبيروني بقري فاخر مع صوص الطماطم وجبنة الموزاريلا الغنية',
    descriptionEn: 'Loaded slices of beef pepperoni layered over melted golden mozzarella',
    image: '/sabah/assets/menu/dish_pizza.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 18.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 28.00 },
    ],
  },
  {
    id: 'pizza-sausage',
    categoryId: 'pizza',
    nameAr: 'بيتزا نقانق',
    nameEn: 'Sausage Pizza',
    price: 18.00,
    calories: 720,
    descriptionAr: 'قطع نقانق لذيذة مع الخضار المشكلة وصلصة البيتزا والموزاريلا',
    descriptionEn: 'Sliced savory sausages with assorted veggies and melted mozzarella',
    image: '/sabah/assets/menu/dish_pizza.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 18.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 28.00 },
    ],
  },
  {
    id: 'pizza-meat',
    categoryId: 'pizza',
    nameAr: 'بيتزا لحم مفروم',
    nameEn: 'Meat Pizza',
    price: 18.00,
    calories: 811,
    descriptionAr: 'لحم بقري مفروم ومتبل مع البصل وصلصة الطماطم وجبنة الموزاريلا',
    descriptionEn: 'Seasoned minced beef with onions, herbs, and mozzarella cheese',
    image: '/sabah/assets/menu/dish_pizza.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 18.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 28.00 },
    ],
  },
  {
    id: 'pizza-chicken-ranch',
    categoryId: 'pizza',
    nameAr: 'بيتزا دجاج رانش',
    nameEn: 'Chicken Pizza Ranch',
    price: 20.00,
    calories: 755,
    descriptionAr: 'قطع دجاج متبلة مع صوص الرانش الغني والفطر وجبنة الموزاريلا الفاخرة',
    descriptionEn: 'Tender chicken bites drizzled with creamy ranch sauce and mushrooms',
    image: '/sabah/assets/menu/dish_pizza.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 20.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 30.00 },
    ],
  },
  {
    id: 'pizza-half-half',
    categoryId: 'pizza',
    nameAr: 'بيتزا نصف ونصف',
    nameEn: 'Half-Half Pizza',
    price: 30.00,
    calories: 550,
    descriptionAr: 'اختر نصفين مختلفين من نكهات البيتزا المفضلة لديك في صينية واحدة كبيرة',
    descriptionEn: 'Enjoy two different pizza flavors of your choice in one large pie',
    image: '/sabah/assets/menu/dish_pizza.png',
    isPopular: true,
  },
  {
    id: 'pizza-chicken',
    categoryId: 'pizza',
    nameAr: 'بيتزا دجاج باربيكيو أو خضار',
    nameEn: 'Chicken Pizza',
    price: 18.00,
    calories: 690,
    descriptionAr: 'قطع دجاج طرية متبلة مع صوص الطماطم والزيتون والفلفل والموزاريلا',
    descriptionEn: 'Seasoned chicken chunks with olives, peppers, and melted cheese',
    image: '/sabah/assets/menu/dish_pizza.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 18.00 },
      { nameAr: 'كبير', nameEn: 'Large', price: 25.00 },
    ],
  },

  // JUICES (Page 2)
  {
    id: 'juice-orange',
    categoryId: 'juices',
    nameAr: 'عصير برتقال طبيعي طازج',
    nameEn: 'Fresh Orange Juice',
    price: 9.00,
    calories: 110,
    descriptionAr: 'برتقال طبيعي 100% معصور طازج بدون أي إضافات',
    descriptionEn: '100% pure fresh squeezed orange juice rich in vitamin C',
    image: '/sabah/assets/menu/dish_juices.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 9.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 14.00 },
      { nameAr: 'جالون عائلي', nameEn: 'Gallon', price: 30.00 },
    ],
  },
  {
    id: 'juice-cocktail-mix',
    categoryId: 'juices',
    nameAr: 'عصير كوكتيل مشكل صباح الليل',
    nameEn: 'Cocktail Mix Juice',
    price: 8.00,
    calories: 120,
    descriptionAr: 'مزيج منعش من الفواكه الاستوائية الطازجة',
    descriptionEn: 'Refreshing blend of fresh seasonal fruits and juices',
    image: '/sabah/assets/menu/dish_juices.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 8.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 12.00 },
      { nameAr: 'جالون عائلي', nameEn: 'Gallon', price: 30.00 },
    ],
  },
  {
    id: 'juice-mango',
    categoryId: 'juices',
    nameAr: 'عصير مانجو طبيعي ثقيل',
    nameEn: 'Fresh Mango Juice',
    price: 8.00,
    calories: 140,
    descriptionAr: 'مانجو طبيعي كثيف ومميز بطعم استوائي لا يقاوم',
    descriptionEn: 'Rich, thick natural mango pulp juice',
    image: '/sabah/assets/menu/dish_juices.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 8.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 12.00 },
      { nameAr: 'جالون عائلي', nameEn: 'Gallon', price: 30.00 },
    ],
  },
  {
    id: 'juice-guava',
    categoryId: 'juices',
    nameAr: 'عصير جوافة طبيعي',
    nameEn: 'Fresh Guava Juice',
    price: 8.00,
    calories: 120,
    descriptionAr: 'جوافة طازجة نقية وغنية بالفيتامينات',
    descriptionEn: 'Smooth, aromatic natural guava juice',
    image: '/sabah/assets/menu/dish_juices.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 8.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 12.00 },
      { nameAr: 'جالون عائلي', nameEn: 'Gallon', price: 30.00 },
    ],
  },
  {
    id: 'juice-strawberry',
    categoryId: 'juices',
    nameAr: 'عصير فراولة طبيعي',
    nameEn: 'Fresh Strawberry Juice',
    price: 8.00,
    calories: 100,
    descriptionAr: 'فراولة طبيعية طازجة مثلجة ومنعشة',
    descriptionEn: 'Sweet and chilled fresh ripe strawberries blended',
    image: '/sabah/assets/menu/dish_juices.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 8.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 12.00 },
      { nameAr: 'جالون عائلي', nameEn: 'Gallon', price: 30.00 },
    ],
  },
  {
    id: 'juice-melon',
    categoryId: 'juices',
    nameAr: 'عصير شمام منعش',
    nameEn: 'Fresh Melon Juice',
    price: 8.00,
    calories: 90,
    descriptionAr: 'شمام طازج بارد يروي العطش',
    descriptionEn: 'Crisp, sweet, and ultra-hydrating melon juice',
    image: '/sabah/assets/menu/dish_juices.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 8.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 12.00 },
      { nameAr: 'جالون عائلي', nameEn: 'Gallon', price: 30.00 },
    ],
  },
  {
    id: 'juice-lemon-mint',
    categoryId: 'juices',
    nameAr: 'عصير ليمون بالنعناع',
    nameEn: 'Lemon Mint Juice',
    price: 10.00,
    calories: 80,
    descriptionAr: 'عصير ليمون منعش مع أوراق النعناع الطازج والثلج المجروش',
    descriptionEn: 'Zesty fresh lemon juice with crushed mint leaves and ice',
    image: '/sabah/assets/menu/dish_juices.png',
    isPopular: true,
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 14.00 },
      { nameAr: 'جالون عائلي', nameEn: 'Gallon', price: 35.00 },
    ],
  },
  {
    id: 'juice-orange-carrot',
    categoryId: 'juices',
    nameAr: 'عصير برتقال مع جزر',
    nameEn: 'Orange with Carrot Juice',
    price: 10.00,
    calories: 120,
    descriptionAr: 'مزيج صحي ومنعش من البرتقال الطازج والجزر الغني بالفوائد',
    descriptionEn: 'Energizing fresh orange juice blended with sweet carrots',
    image: '/sabah/assets/menu/dish_juices.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 10.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 14.00 },
      { nameAr: 'جالون عائلي', nameEn: 'Gallon', price: 35.00 },
    ],
  },
  {
    id: 'juice-banana',
    categoryId: 'juices',
    nameAr: 'عصير موز بالحليب',
    nameEn: 'Banana Milk Juice',
    price: 8.00,
    calories: 140,
    descriptionAr: 'موز طازج مخفوق مع الحليب البارد ورشة فانيلا خفيفة',
    descriptionEn: 'Fresh bananas blended with creamy cold milk',
    image: '/sabah/assets/menu/dish_juices.png',
    options: [
      { nameAr: 'صغير', nameEn: 'Small', price: 8.00 },
      { nameAr: 'وسط', nameEn: 'Medium', price: 12.00 },
    ],
  },

  // BEVERAGES & ADD-ONS (Page 2)
  {
    id: 'drink-kinza',
    categoryId: 'beverages',
    nameAr: 'مشروب كينزا (Kinza)',
    nameEn: 'Kinza Soda Drink',
    price: 2.50,
    calories: 120,
    descriptionAr: 'مشروب غازي بارد ومنعش (كولا أو ليمون أو حمضيات)',
    descriptionEn: 'Chilled Kinza carbonated soft drink',
  },
  {
    id: 'drink-pepsi',
    categoryId: 'beverages',
    nameAr: 'بيبسي بارد (Pepsi)',
    nameEn: 'Pepsi',
    price: 3.00,
    calories: 150,
    descriptionAr: 'علبة بيبسي مثلجة منعشة',
    descriptionEn: 'Cold can of Pepsi',
  },
  {
    id: 'drink-water',
    categoryId: 'beverages',
    nameAr: 'مياه معدنية نقية',
    nameEn: 'Bottled Mineral Water',
    price: 1.00,
    calories: 0,
    descriptionAr: 'عبوة مياه شرب معبأة نقية',
    descriptionEn: 'Pure bottled drinking water',
  },
  {
    id: 'add-garlic-sauce',
    categoryId: 'beverages',
    nameAr: 'ثومية إضافية (مثومة)',
    nameEn: 'Extra Garlic Sauce (Toum)',
    price: 2.00,
    calories: 90,
    descriptionAr: 'صلصة الثومية الشامية الكثيفة والشهيرة لمطعم صباح الليل',
    descriptionEn: 'Signature creamy garlic toum dip',
  },
  {
    id: 'add-spicy-garlic',
    categoryId: 'beverages',
    nameAr: 'ثومية سبايسي حارة (مثومة سبايسي)',
    nameEn: 'Spicy Garlic Sauce',
    price: 2.00,
    calories: 95,
    descriptionAr: 'ثومية مع خلطة الشطة الحارة المميزة',
    descriptionEn: 'Signature spicy garlic toum sauce with chili kick',
  },
  {
    id: 'add-small-hummus',
    categoryId: 'beverages',
    nameAr: 'حمص صغير إضافي',
    nameEn: 'Extra Small Hummus',
    price: 2.00,
    calories: 100,
    descriptionAr: 'علبة حمص صغيرة طازجة مع زيت الزيتون للتغميس',
    descriptionEn: 'Small cup of fresh hummus dip with olive oil',
  },
];
