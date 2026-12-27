/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SabahApp — the full Sabah El Lail reference app, hoisted into Next.js as a
 * single client component. Fed its content through props so one restaurant
 * (its own fixture menu) or another (any DB-driven profile mapped to the
 * same shape) can render through it.
 */
'use client';

import { arrangeSections } from './section-plan';
import Link from 'next/link';
import React, { useState, useMemo, useEffect, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { currencyUnit, formatAmount } from './money';
import { hoursLine } from './hours';
import { cartStorageKey, getCart, getServerCart, setCart as writeCart, subscribeToCart } from './cart-store';
import {
  MENU_CATEGORIES as DEFAULT_CATEGORIES,
  MENU_ITEMS as DEFAULT_ITEMS,
  RESTAURANT_INFO as DEFAULT_INFO,
} from './data/menuData';
import type { MenuItem, MenuCategory, RestaurantInfo } from './data/menuData';
import { SabahDataProvider, useDishControlsReady, type HeroSlide, type MenuOffer } from './context';
import type { CartItem, Language } from './types';
import { ASAD_MENU_ID, asadCategories, belongsToCategory } from './asad-sections';
import { CategoryDirectory, AsadMobileNav } from './components/AsadNavigation';
import { AsadCatering } from './components/AsadCatering';
import { readStorefrontConfig, type StorefrontConfig } from './storefront-config';

import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { CategoryNav } from './components/CategoryNav';
import { MenuSearchAndFilter } from './components/MenuSearchAndFilter';
import { SectionDishes } from './components/SectionDishes';
import { effectiveSectionStyle, resolveSectionLayout, sectionDevice, type SectionDevice, type SectionLayout } from './section-layout';
import { selectionKey, stillValid } from './choices';
import { useMinute } from './clock';
import { InstallPrompt } from './components/InstallPrompt';
import { WelcomeGreeting } from './components/WelcomeGreeting';
import { DEALS_ID, dealsOf } from './deals';
import { matchesMenuSearch } from '@/lib/search-text';
import { matchesQuickMenuFilter, parseMenuBudget, type QuickMenuFilter } from './quick-menu-filter';
import type { OfferSort } from '@/lib/discount';
import { OffersStrip } from './components/OffersStrip';
import { PromotionBanner, PromotionPopup } from './components/PromotionCampaign';
import { activePromotionOffers, dailyCampaigns, sectionCampaigns, choosePopupOffer, promotionPlacements } from './promotions';
import { CustomerReviewsSection } from './components/CustomerReviewsSection';
import { GoogleLocationSection } from './components/GoogleLocationSection';
import { CaloriesTableModal } from './components/CaloriesTableModal';
import { ItemCustomizeModal } from './components/ItemCustomizeModal';
import { CartDrawer } from './components/CartDrawer';
import { LoyaltyWallet } from './components/LoyaltyWallet';
import { OffersSignup } from './components/OffersSignup';
import { QrCodeModal } from './components/QrCodeModal';
import { Footer } from './components/Footer';
import { CustomCategoryNavigation } from './components/CustomCategoryNavigation';
import { hasCustomCategoryNavigation } from './category-navigation';
import { VisualCategoryRail } from './components/VisualCategoryRail';
import { SmartSectionsBar } from './components/SmartSectionsBar';
import { ComboBuilderModal } from './components/ComboBuilderModal';
import {
  CustomerStatusBanners,
  CustomerUtilityModal,
  DeliveryChannelsBar,
  type UtilitySheetTab,
} from './components/CustomerUtilityModals';
import { GlobalBottomNav } from './components/GlobalBottomNav';
import { getNorivaV5Theme, norivaThemeCssVars } from '@/design/noriva-v5-themes';
import type { PublicProfile, PublicDeliveryChannel } from '@/server/profile/types';
import { ShoppingBag, MessageCircle, Phone, ArrowUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

/** Dishes whose photos load first: the first row or two of the first section. */
const FIRST_PHOTOS = 4;

const DEFAULT_STOREFRONT_CONFIG = readStorefrontConfig(null);

export interface SabahAppProps {
  restaurantInfo?: RestaurantInfo;
  menuCategories?: MenuCategory[];
  menuItems?: MenuItem[];
  initialLang?: Language;
  logoUrl?: string | null;
  /** The restaurant's own welcome figure, if it has set one. */
  welcome?: { url: string; altAr: string | null; altEn: string | null } | null;
  slides?: HeroSlide[];
  qrDataUri?: string | null;
  /** How dishes are laid out by default; the visitor can still switch. */
  imageLayout?: 'grid' | 'list' | 'large';
  /** Light when the owner chose a light page colour; dark by default. */
  tone?: 'light' | 'dark';
  /** Photo frame shape on dish cards. */
  imageShape?: 'landscape' | 'square' | 'portrait';
  /** Which menu colours the owner set by hand (the rest follow the brand). */
  customColors?: { page: boolean; card: boolean; price: boolean };
  /** The restaurant's permanent id; it scopes the visitor's cart. */
  publicId?: string;
  preview?: boolean;
  previewPanel?: { dish?: MenuItem; delivery: boolean; km?: number; welcome: boolean; close: () => void };
  branchKey?: string;
  branches?: { key: string; nameAr: string; nameEn: string | null; directOrdering?: boolean }[];
  menuKey?: string;
  /** Current offers, for the strip in the middle of the menu. */
  offers?: MenuOffer[];
  loyalty?: PublicProfile['loyalty'];
  /** How the automatic "offers & savings" section orders discounted dishes. */
  offersSort?: OfferSort;
  /** When a discount next starts or ends (ISO): the page refreshes then. */
  offersRefreshAt?: string | null;
  /** Order of the page's sections. */
  sectionOrder?: string[];
  /** Offers inside the menu (after the second category) or in their own place. */
  offersInsideMenu?: boolean;
  storefrontConfig?: StorefrontConfig;
  categoryPage?: string;
  itemPage?: string;
  heroEffect?: string;
  /** Milliseconds each hero slide stays; the effect's own pace when absent. */
  heroIntervalMs?: number;
  dishEffect?: string;
  backgroundStyle?: string;
  brandColors?: { colorPrimary?: string | null; colorAccent?: string | null };
  deliveryChannels?: PublicDeliveryChannel[];
}

export default function App({
  restaurantInfo,
  menuCategories,
  menuItems,
  initialLang,
  logoUrl = null,
  welcome = null,
  slides = [],
  qrDataUri = null,
  imageLayout = 'grid',
  publicId,
  preview = false,
  previewPanel,
  branchKey,
  branches,
  menuKey,
  offers = [],
  loyalty,
  offersSort = 'PERCENT',
  offersRefreshAt = null,
  sectionOrder = ['hero', 'menu', 'offers', 'reviews', 'location'],
  offersInsideMenu = true,
  storefrontConfig = DEFAULT_STOREFRONT_CONFIG,
  categoryPage,
  itemPage,
  heroEffect = 'slide',
  heroIntervalMs,
  dishEffect = 'zoom',
  backgroundStyle = 'solid',
  tone = 'dark',
  imageShape = 'landscape',
  customColors = { page: false, card: false, price: false },
  brandColors,
  deliveryChannels = [],
}: SabahAppProps = {}) {
  const BASE_INFO: RestaurantInfo = restaurantInfo ?? DEFAULT_INFO;

  // The admin's photo layout cards open the menu at the dishes. Scrolling this
  // window only — a #fragment would also scroll the admin page around it.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('focus') !== 'dishes') return;
    const dishes = document.getElementById('menu-items-container');
    if (dishes) window.scrollTo(0, dishes.getBoundingClientRect().top + window.scrollY - stickyOffset());
  }, []);

  // Opening hours depend on the visitor's "now", so they are worked out in
  // the browser (and refreshed each minute); the server render carries no
  // time-sensitive claim.
  const minute = useMinute();
  const controlsReady = useDishControlsReady();

  // A discount that starts or ends while the page is open changes the prices
  // shown: refresh at that instant (only when it is within the day).
  useEffect(() => {
    if (!offersRefreshAt) return;
    const wait = new Date(offersRefreshAt).getTime() - Date.now();
    if (!(wait < 24 * 60 * 60 * 1000)) return;
    const id = setTimeout(() => window.location.reload(), Math.max(0, wait) + 1500);
    return () => clearTimeout(id);
  }, [offersRefreshAt]);

  // The automatic section: every dish with a live discount, in the chosen order.
  const deals = useMemo(() => dealsOf(menuItems ?? [], offersSort), [menuItems, offersSort]);
  const hours = useMemo(
    () => (minute === null || !BASE_INFO.workingHours ? null : hoursLine(BASE_INFO.workingHours, new Date(minute * 60_000))),
    [minute, BASE_INFO.workingHours],
  );

  const RESTAURANT_INFO: RestaurantInfo = hours
    ? { ...BASE_INFO, openingHoursAr: hours.ar, openingHoursEn: hours.en }
    : BASE_INFO;
  const hasDirectBranches = branches?.some(({ directOrdering }) => directOrdering) ?? false;
  const requiresBranch = hasDirectBranches && !branchKey;
  const isAsad = publicId === ASAD_MENU_ID;
  const catalogueNavigation = !preview && (isAsad || Boolean(categoryPage || itemPage));
  const hasStorefront = Boolean(publicId);
  const baseCategories = menuCategories ?? DEFAULT_CATEGORIES;
  const MENU_ITEMS: MenuItem[] = menuItems ?? DEFAULT_ITEMS;
  const originals = useMemo(
    () => hasStorefront ? asadCategories(baseCategories, MENU_ITEMS, isAsad).filter(({ id }) =>
      (!preview || MENU_ITEMS.some(item=>belongsToCategory(item,id,isAsad))) &&
      (!isAsad || !storefrontConfig.onlyAvailableCategories || MENU_ITEMS.some((item) => !item.isUnavailable && belongsToCategory(item, id))) &&
      (id !== 'smart-recent' || storefrontConfig.newItemsSection) &&
      (id !== 'smart-popular' || storefrontConfig.popularSection) &&
      (id !== 'smart-new' || storefrontConfig.classicsSection)
    ) : baseCategories,
    [preview, baseCategories, hasStorefront, isAsad, MENU_ITEMS, storefrontConfig.onlyAvailableCategories, storefrontConfig.newItemsSection, storefrontConfig.popularSection, storefrontConfig.classicsSection],
  );


  const plan = useMemo(() => arrangeSections(storefrontConfig, baseCategories, originals, MENU_ITEMS, deals, isAsad),
    [storefrontConfig, baseCategories, originals, MENU_ITEMS, deals, isAsad]);
  const MENU_CATEGORIES = plan?.categories ?? originals;
  const includesDish = React.useCallback((dish: MenuItem, id: string) =>
    plan?.ranks.get(id)?.has(dish.id) ?? belongsToCategory(dish, id, isAsad), [plan, isAsad]);

  const [lang, setLang] = useState<Language>(initialLang ?? 'ar');
  const [localCategory, setSelectedCategory] = useState<string>('all');
  const selectedCategory = categoryPage ?? localCategory;
  const detailItem = itemPage ? MENU_ITEMS.find(({ id }) => id === itemPage) : undefined;
  const catalogueRoot = `/m/${encodeURIComponent(publicId ?? '')}`;
  const contextQuery = new URLSearchParams({
    lang,
    ...(branchKey ? { branch: branchKey } : {}),
    ...(menuKey ? { menu: menuKey } : {}),
  }).toString();
  const homePath = branchKey ? `/b/${encodeURIComponent(branchKey)}` : menuKey ? `/menu/${encodeURIComponent(menuKey)}` : '';
  const homeHref = `${catalogueRoot}${homePath}?lang=${lang}`;
  const categoryHref = (id: string) => !preview && baseCategories.some((category) => category.id === id)
    ? `${catalogueRoot}/category/${encodeURIComponent(id)}?${contextQuery}` : undefined;
  const itemHref = (code: string) => `${catalogueRoot}/item/${encodeURIComponent(code)}?${contextQuery}`;
  const currentCategory = baseCategories.find(({ id }) => id === (categoryPage ?? detailItem?.categoryId));
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categorySort, setCategorySort] = useState('menu');
  const [activeFilter, setActiveFilter] = useState<QuickMenuFilter>('all');
  const [maxPrice, setMaxPrice] = useState('30');
  // The visitor's own grid/list switch; until they touch it every section
  // follows the layout the restaurant chose for it.
  const [visitorView, setVisitorView] = useState<'grid' | 'list' | null>(null);
  // A visitor's own choice for one section (cards or list). It wins over the
  // restaurant-wide view and the section's layout, and a change to the
  // restaurant-wide view clears it.
  const [sectionViews, setSectionViews] = useState<Record<string, 'cards' | 'list'>>({});
  const changeViewForAll = (mode: 'grid' | 'list') => {
    setVisitorView(mode);
    setSectionViews({});
  };

  const device = useSyncExternalStore(subscribeSectionDevice, currentSectionDevice, serverSectionDevice);
  const collections = storefrontConfig.collectionLayouts;
  const configuredSectionStyle = (cat: MenuCategory) => cat.id === 'smart-recent' && collections && isAsad
    ? collections.recent.layout : effectiveSectionStyle(cat.displayStyle ?? 'auto', cat.deviceStyles, device);

  // What a section is drawn as: the visitor's choice, else the restaurant-wide
  // view, else the layout the restaurant chose for the section.
  const sectionLayout = (cat: MenuCategory, count: number): SectionLayout => {
    const choice = sectionViews[cat.id];
    if (choice === 'list') return { kind: 'list' };
    if (choice === 'cards') return resolveSectionLayout('grid', imageLayout === 'list' ? 'grid' : imageLayout, count);
    if (visitorView === 'list') return { kind: 'list' };
    return resolveSectionLayout(
      configuredSectionStyle(cat),
      visitorView === 'grid' && imageLayout === 'list' ? 'grid' : imageLayout,
      count,
    );
  };
  const viewMode = visitorView ?? (imageLayout === 'list' ? 'list' : 'grid');
  
  // Modals & Drawers
  const [activeItemForCustomization, setActiveItemForCustomization] = useState<MenuItem | null>(null);
  // Opening a dish is the visitor's first real step: the install offer waits for it.
  const [dishOpened, setDishOpened] = useState(false);
  const openDish = (dish: MenuItem) => {
    setDishOpened(true);
    setActiveItemForCustomization(dish);
  };
  const [isCartOpen, setIsCartOpen] = useState(false);
  // A suggestion opened from the cart or from another sheet: that dish's own sheet.
  const openSuggested = (dish: MenuItem) => {
    setIsCartOpen(false);
    openDish(dish);
  };
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [isCaloriesOpen, setIsCaloriesOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isComboOpen, setIsComboOpen] = useState(false);
  const [utilityTab, setUtilityTab] = useState<UtilitySheetTab | null>(null);

  const v5Theme = useMemo(
    () => getNorivaV5Theme(storefrontConfig.themePreset),
    [storefrontConfig.themePreset],
  );
  const cloudKitchenMode =
    storefrontConfig.cloudKitchenMode || Boolean(v5Theme?.layout.cloudKitchenMode);
  const isClosedNow = Boolean(hours && hours.en.startsWith('Closed'));

  const favStorageKey = `noriva_favs_${publicId ?? 'reference'}`;
  const [favorites, setFavorites] = useState<string[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(favStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setFavorites(parsed.filter((v): v is string => typeof v === 'string'));
          }
        }
      } catch {
        // Ignore storage errors in private browsing.
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [favStorageKey]);

  const toggleFavorite = (itemId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId];
      try {
        window.localStorage.setItem(favStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  };

  const favoriteItems = useMemo(
    () => MENU_ITEMS.filter((item) => favorites.includes(item.id)),
    [MENU_ITEMS, favorites],
  );

  // Cart state
  // One cart per restaurant, read without disturbing hydration.
  const cartKey = cartStorageKey(publicId ?? 'reference');
  const visitorCart = useSyncExternalStore(subscribeToCart, () => getCart(cartKey), getServerCart);
  const [previewCart, setPreviewCart] = useState<CartItem[]>([]);
  const panel = preview ? previewPanel : undefined;
  const sampleDish = panel?.delivery && MENU_ITEMS.find(item => !item.noPrice && !item.isUnavailable);
  const storedCart = preview ? previewCart : visitorCart;
  const setCart = (update: CartItem[] | ((previous: CartItem[]) => CartItem[])) => {
    if (preview) setPreviewCart(update);
    else writeCart(cartKey, typeof update === 'function' ? update : () => update);
  };

  // A stored cart can outlive the menu it came from: a dish removed, marked
  // unavailable or repriced since. Those lines are dropped rather than sent
  // to the restaurant at a price it no longer charges.
  const cart = useMemo(
    () =>
      storedCart.filter((line) => {
        const current = MENU_ITEMS.find((dish) => dish.id === line.item?.id);
        return Boolean(
          current &&
            !current.isUnavailable &&
            !current.noPrice &&
            current.price === line.item.price &&
            stillValid(current.choices ?? [], line.choices),
        );
      }),
    [storedCart, MENU_ITEMS],
  );

  // In Next.js the <html> `lang` and `dir` attributes are owned by the
  // layout and this app renders inside a profile root that already carries
  // them, so there is nothing to mutate here. Kept as a no-op comment so a
  // reader can see the deliberate omission.

  // The sticky header and category bar change height with the width, the
  // language and the restaurant's name: measure them, and let every scroll
  // target clear them (`--sf-sticky` feeds `scroll-margin-top`).
  useEffect(() => {
    const update = () => {
      const header = document.querySelector<HTMLElement>('header[data-sticky-bar]');
      if (header) document.documentElement.style.setProperty('--asad-header-height', `${header.getBoundingClientRect().height}px`);
      document.documentElement.style.setProperty('--sf-sticky', `${stickyOffset()}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    document.querySelectorAll('[data-sticky-bar]').forEach((bar) => observer.observe(bar));
    return () => observer.disconnect();
  }, [branchKey, categoryPage, itemPage, lang]);

  // Track scroll position for Back to Top button
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Switching language re-renders the page in that language on the server
  // (`?lang=`), so the page root's lang/dir, the metadata and analytics all
  // agree with what is on screen. The permanent path — what the QR encodes —
  // never changes; only the query does.
  const router = useRouter();
  const toggleLanguage = () => {
    const next: Language = lang === 'ar' ? 'en' : 'ar';
    setLang(next);
    const url = new URL(window.location.href);
    url.searchParams.set('lang', next);
    router.replace(`${url.pathname}${url.search}${url.hash}`, { scroll: false });
  };

  // Cart Operations
  // A suggested dish added from the dish sheet or the cart: one, plain, and
  // the cart stays where it is.
  const quickAdd = (dish: MenuItem) => {
    // A dish with a choice to make (a size, a rice) opens its sheet instead:
    // it cannot go to the kitchen half-ordered.
    if ((dish.choices ?? []).some((group) => group.min > 0)) {
      setIsCartOpen(false);
      openDish(dish);
      return;
    }
    announceAdded(dish, 1);
    setCart((prev) => {
      const existing = prev.find(
        (line) => line.item.id === dish.id && !line.selectedOption && !line.choices?.length && !line.notes && !line.spiceLevel,
      );
      if (existing) {
        return prev.map((line) =>
          line === existing ? { ...line, quantity: line.quantity + 1, totalPrice: line.unitPrice * (line.quantity + 1) } : line,
        );
      }
      return [
        ...prev,
        { cartItemId: `${dish.id}-${Date.now()}`, item: dish, quantity: 1, unitPrice: dish.price, totalPrice: dish.price },
      ];
    });
  };

  // A brief, polite "added" for screen readers and a bump on the cart badge.
  // `addedCount` only grows (it drives the badge); the announcement names the
  // dish and the new total, so a second add is announced too.
  const [addedCount, setAddedCount] = useState(0);
  const [addedNotice, setAddedNotice] = useState('');
  const announceAdded = (dish: MenuItem, quantity: number) => {
    setAddedCount((count) => count + 1);
    const total = cart.reduce((sum, line) => sum + line.quantity, 0) + quantity;
    setAddedNotice(
      lang === 'ar'
        ? `تمت إضافة ${dish.nameAr} — في الطلب ${total}`
        : `Added ${dish.nameEn} — ${total} in your order`,
    );
  };
  useEffect(() => {
    if (!addedNotice) return;
    const id = setTimeout(() => setAddedNotice(''), 2500);
    return () => clearTimeout(id);
  }, [addedNotice]);

  const handleAddToCart = (newItem: CartItem) => {
    announceAdded(newItem.item, newItem.quantity);
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (ci) =>
          ci.item.id === newItem.item.id &&
          ci.selectedOption?.nameAr === newItem.selectedOption?.nameAr &&
          selectionKey(ci.choices) === selectionKey(newItem.choices) &&
          ci.spiceLevel === newItem.spiceLevel &&
          ci.extraCheese === newItem.extraCheese &&
          ci.extraGarlic === newItem.extraGarlic &&
          ci.extraSpicyGarlic === newItem.extraSpicyGarlic &&
          ci.extraHummus === newItem.extraHummus &&
          ci.notes === newItem.notes
      );

      if (existingIndex > -1) {
        const updated = [...prev];
        const exist = updated[existingIndex];
        if (exist) {
          const newQty = exist.quantity + newItem.quantity;
          updated[existingIndex] = {
            ...exist,
            quantity: newQty,
            totalPrice: exist.unitPrice * newQty,
          };
        }
        return updated;
      }
      return [...prev, newItem];
    });
    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (cartItemId: string, newQty: number) => {
    if (newQty <= 0) {
      handleRemoveItem(cartItemId);
      return;
    }
    setCart((prev) =>
      prev.map((ci) =>
        ci.cartItemId === cartItemId
          ? { ...ci, quantity: newQty, totalPrice: ci.unitPrice * newQty }
          : ci
      )
    );
  };

  const handleRemoveItem = (cartItemId: string) => {
    setCart((prev) => prev.filter((ci) => ci.cartItemId !== cartItemId));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const totalCartCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const totalCartPrice = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.totalPrice, 0);
  }, [cart]);

  // Filtered Items logic
  const filteredItems = useMemo(() => {
    return MENU_ITEMS.filter((item) => {
      if (selectedCategory !== 'all' && !includesDish(item, selectedCategory)) {
        return false;
      }

      // Spelling-tolerant: أ/ا, ة/ه, ى/ي, tashkeel and digits all fold together.
      const category = baseCategories.find(({ id }) => id === item.categoryId);
      if (searchQuery.trim() && !matchesMenuSearch(searchQuery,
        [item.nameAr, item.nameEn, category?.nameAr, category?.nameEn],
        [item.descriptionAr, item.descriptionEn, item.ingredientsAr, item.ingredientsEn, ...(item.tags ?? [])],
      )) {
        return false;
      }

      return matchesQuickMenuFilter(item, activeFilter, parseMenuBudget(maxPrice));
    });
  }, [selectedCategory, searchQuery, activeFilter, maxPrice, MENU_ITEMS, isAsad, baseCategories, includesDish]);

  // Group items by category for layout
  const categoriesToDisplay = useMemo(() => {
    if (selectedCategory !== 'all') {
      const cat = MENU_CATEGORIES.find((c) => c.id === selectedCategory);
      return cat ? [cat] : [];
    }
    return MENU_CATEGORIES;
  }, [selectedCategory, MENU_CATEGORIES]);

  // The first section on screen: its first photos are above the fold, so
  // they load at once instead of waiting their turn.
  const activeOffers = activePromotionOffers(offers, minute === null ? 0 : minute * 60_000);
  const dailyOffers = dailyCampaigns(activeOffers);
  const stripOffers = sectionCampaigns(activeOffers);
  const preferredOffer = choosePopupOffer(activeOffers, storefrontConfig.popupOfferKey);
  const firstDeal = deals[0];
  const popupOffer = preferredOffer ?? (firstDeal ? {
    key: 'dish:' + firstDeal.id, titleAr: firstDeal.nameAr, titleEn: firstDeal.nameEn,
    descriptionAr: firstDeal.descriptionAr ?? '', descriptionEn: firstDeal.descriptionEn ?? '',
    image: firstDeal.image, imageSrcSet: firstDeal.imageSrcSet, price: firstDeal.price,
    originalPrice: firstDeal.sale?.originalPrice, endsAt: firstDeal.sale?.endsAt, dish: firstDeal,
  } : undefined);
  const showPopup = Boolean(publicId && !categoryPage && !itemPage && storefrontConfig.offerPopupEnabled && popupOffer);
  const placementCategories = categoriesToDisplay.filter(cat =>
    filteredItems.some(item => includesDish(item, cat.id))).map(cat => cat.id);
  const placements = !categoryPage && selectedCategory === 'all' && activeFilter === 'all' && !searchQuery.trim()
    ? promotionPlacements(activeOffers, placementCategories, storefrontConfig) : new Map<string, MenuOffer[]>();
  const goToOffers = () => {
    const target = document.getElementById('daily-offers') ?? document.querySelector('[data-offers-strip]') ?? document.getElementById(DEALS_ID) ?? document.getElementById('menu-items-container');
    target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const pageBanners = Object.fromEntries(['top','after-hero','after-menu','before-location','bottom'].map(slot => [slot,
    !categoryPage && !itemPage ? placements.get('slot:' + slot)?.map(offer =>
      <PromotionBanner key={slot + ':' + offer.key} offer={offer} lang={lang} currency={RESTAURANT_INFO.currency} preview={preview} onSeeOffer={goToOffers} />) : null,
  ]));
  const showDeals = !plan && storefrontConfig.dealsSection && selectedCategory === 'all' && activeFilter === 'all' && searchQuery.trim() === '' && deals.length > 0;
  const firstSectionId = showDeals
    ? DEALS_ID
    : categoriesToDisplay.find((cat) => filteredItems.some((item) => includesDish(item, cat.id)))?.id;

  const isAr = lang === 'ar';
  const offersHref = dailyOffers.length > 0 && !categoryPage && !itemPage && selectedCategory === 'all' && activeFilter === 'all' && !searchQuery.trim() ? '#daily-offers' : stripOffers.length > 0 && (offersInsideMenu || sectionOrder.includes('offers'))
    ? '#asad-offers'
    : showDeals || plan?.ranks.has(DEALS_ID) ? `#${DEALS_ID}` : undefined;

  // The page's sections, in the order the restaurant chose on the Design page.
  // Reordered in the DOM, not with CSS, so reading and focus order follow the
  // order on screen.
  const navConfig = storefrontConfig.categoryNavigation;
  const customNav = hasStorefront && hasCustomCategoryNavigation(navConfig);
  const categoryDirectory = hasStorefront && (customNav ? navConfig.directory : storefrontConfig.categoryDirectory) &&
    selectedCategory === 'all' && !searchQuery && activeFilter === 'all' ? (
      <CategoryDirectory
        expanded={isAsad}
        categories={storefrontConfig.onlyAvailableCategories
          ? MENU_CATEGORIES.filter(({ id }) => MENU_ITEMS.some((item) => !item.isUnavailable && includesDish(item, id)))
          : MENU_CATEGORIES}
        lang={lang} onSelect={setSelectedCategory} hrefFor={categoryHref} />
    ) : null;

  const customCategories = storefrontConfig.onlyAvailableCategories
    ? MENU_CATEGORIES.filter(({ id }) => MENU_ITEMS.some(item => !item.isUnavailable && includesDish(item, id)))
    : MENU_CATEGORIES;
  const customCategoryRail = customNav ? <CustomCategoryNavigation config={navConfig} fallbackStyle={storefrontConfig.categoryStyle}
    categories={customCategories} selected={selectedCategory} lang={lang}
    count={id => MENU_ITEMS.filter(item => !item.isUnavailable && includesDish(item, id)).length}
    hrefFor={isAsad ? categoryHref : undefined}
    onSelect={id => {
      if (categoryPage) {
        router.push(categoryHref(id) ?? `${homeHref}#${id === 'all' ? 'menu-section' : encodeURIComponent(id)}`);
        return;
      }
      setSelectedCategory(id);
      const el = document.getElementById('menu-items-container');
      if (el) window.scrollTo({top: el.getBoundingClientRect().top + window.scrollY - stickyOffset(), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    }} /> : null;
  const sections: Record<string, React.ReactNode> = {
    hero: (
      <>
        {/* 2. Full-Width Panoramic Hero Section with Gourmet Platter Presentation */}
        <HeroSection 
          lang={lang} 
          effect={heroEffect}
          intervalMs={heroIntervalMs}
          bannerLayout={storefrontConfig.heroBannerLayout}
          onOpenCalories={() => setIsCaloriesOpen(true)}
          onSelectFeaturedItem={(item) => openDish(item)}
        />
        <CustomerStatusBanners
          isClosed={isClosedNow}
          openingHoursText={isAr ? RESTAURANT_INFO.openingHoursAr : RESTAURANT_INFO.openingHoursEn}
          lang={lang}
        />
        {storefrontConfig.deliveryChannelsBar && deliveryChannels.length > 0 ? (
          <DeliveryChannelsBar
            channels={deliveryChannels}
            lang={lang}
            cloudKitchenMode={cloudKitchenMode}
          />
        ) : null}
      </>
    ),
    menu: (
      <>
        {/* 3. Menu Category Sticky Bar */}
        <div id="menu-section" className="scroll-mt-14 sm:scroll-mt-18">
          {customNav ? <>
            {navConfig.directory ? categoryDirectory : null}
            {navConfig.position === 'menu' || categoryPage || !sectionOrder.includes('hero') ? customCategoryRail : null}
          </> : v5Theme && !categoryPage && storefrontConfig.categoryStyle !== 'pills' ? (
            <VisualCategoryRail
              categories={MENU_CATEGORIES}
              selectedCategory={selectedCategory}
              lang={lang}
              style={storefrontConfig.categoryStyle}
              hrefForCategory={isAsad ? categoryHref : undefined}
              onSelectCategory={(id) => {
                setSelectedCategory(id);
                const el = document.getElementById('menu-items-container');
                if (el) {
                  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  window.scrollTo({
                    top: el.getBoundingClientRect().top + window.scrollY - stickyOffset(),
                    behavior: reduce ? 'auto' : 'smooth',
                  });
                }
              }}
            />
          ) : (
            <>
              {isAsad ? categoryDirectory : null}
              <CategoryNav
                lang={lang}
                selectedCategory={selectedCategory}
                directory={isAsad ? undefined : categoryDirectory}
                hrefForCategory={isAsad ? categoryHref : undefined}
                onSelectCategory={(id) => {
                  if (categoryPage) {
                    router.push(categoryHref(id) ?? `${homeHref}#${id === "all" ? "menu-section" : encodeURIComponent(id)}`);
                    return;
                  }
                  setSelectedCategory(id);
                  const el = document.getElementById('menu-items-container');
                  if (el) {
                    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - stickyOffset(), behavior: reduce ? 'auto' : 'smooth' });
                  }
                }}
              />
            </>
          )}

          {(v5Theme || collections) && !categoryPage && selectedCategory === 'all' && searchQuery.trim() === '' && activeFilter === 'all' ? (
            <SmartSectionsBar
              themed={!!v5Theme}
              recentCategory={isAsad && !!collections}
              items={MENU_ITEMS}
              categories={MENU_CATEGORIES}
              currency={RESTAURANT_INFO.currency}
              lang={lang}
              config={plan ? {...storefrontConfig,todaysOffersSection:false,chefsPickSection:false,newItemsSection:false} : storefrontConfig}
              favorites={favorites}
              onToggleFavorite={toggleFavorite}
              onSelectItem={(item) => openDish(item)}
              onJumpCategory={(catId) => {
                setSelectedCategory(catId);
                const el = document.getElementById('menu-items-container');
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onOpenComboBuilder={storefrontConfig.comboBuilderEnabled ? () => setIsComboOpen(true) : undefined}
            />
          ) : null}

          {/* 4. Search & Filters with View Mode Toggle */}
          <div id={isAsad ? 'asad-menu-search' : undefined} className="sf-scroll-target">
          <MenuSearchAndFilter
            lang={lang}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            maxPrice={maxPrice}
            onMaxPriceChange={setMaxPrice}
            currencyLabel={currencyUnit(RESTAURANT_INFO.currency, isAr)}
            resultCount={filteredItems.length}
            viewMode={viewMode}
            onToggleViewMode={changeViewForAll}
            onOpenCaloriesModal={() => setIsCaloriesOpen(true)}
            showSearch={isAsad || MENU_ITEMS.length >= MENU_SEARCH_THRESHOLD}
            offerCount={MENU_ITEMS.filter((item) => item.isOffer && !item.isUnavailable).length}
          />

          </div>
          {categoryPage && filteredItems.length > 1 ? (
            <label className="asad-category-sort">
              {isAr ? 'ترتيب الأصناف' : 'Sort dishes'}
              <select disabled={!controlsReady} value={categorySort} onChange={(event) => setCategorySort(event.target.value)}>
                <option value="menu">{isAr ? 'ترتيب القائمة' : 'Menu order'}</option>
                <option value="price-up">{isAr ? 'السعر من الأقل' : 'Lowest price'}</option>
                <option value="price-down">{isAr ? 'السعر من الأعلى' : 'Highest price'}</option>
                <option value="name">{isAr ? 'الاسم' : 'Name'}</option>
              </select>
            </label>
          ) : null}

          {!categoryPage && selectedCategory === 'all' && activeFilter === 'all' && !searchQuery.trim() && dailyOffers.length > 0 ? (
            <div className="max-w-[1400px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-4"><OffersStrip lang={lang} offers={dailyOffers} daily layout={storefrontConfig.dailyOfferLayout} /></div>
          ) : null}
          {isAsad && !categoryPage && offersInsideMenu && stripOffers.length > 0 ? (
            <div id="asad-offers" className="asad-offer-wrap sf-scroll-target"><OffersStrip lang={lang} offers={stripOffers} /></div>
          ) : null}
          {/* 5. Menu Items Display */}
          <div id="menu-items-container" className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-6 sm:py-10 space-y-8 sm:space-y-12">
            {/* The automatic section: appears only while some dish has a live discount. */}
            {showDeals ? (
              <section id={DEALS_ID} data-dish-shape={collections?.deals.shape} data-deals-section aria-label={isAr ? 'العروض والتوفير' : 'Deals & savings'} className="space-y-3 sm:space-y-6 sf-scroll-target">
                <div className="flex items-end justify-between gap-2 pb-2.5 sm:pb-3.5 border-b border-amber-500/40">
                  <div className="flex items-center gap-2.5">
                    <span aria-hidden="true" className="text-xl">🔥</span>
                    <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                      {isAr ? 'العروض والتوفير' : 'Deals & savings'}
                    </h2>
                    <span className="text-xs text-amber-400 font-mono font-bold bg-stone-900/90 px-2.5 py-0.5 rounded-full border border-amber-500/30" data-deals-count>
                      {deals.length}
                    </span>
                  </div>
                </div>
                <SectionDishes
                  layout={resolveSectionLayout(collections?.deals.layout ?? 'auto', visitorView === 'grid' && imageLayout === 'list' ? 'grid' : imageLayout, deals.length)}
                  dishes={deals}
                  lang={lang}
                  onSelect={(item) => openDish(item)}
                  eager={FIRST_PHOTOS}
                />
              </section>
            ) : null}
            {categoriesToDisplay.map((cat: MenuCategory, catIndex: number) => {
              const itemsInThisCat = filteredItems.filter((i) => includesDish(i, cat.id));
              const rank = plan?.ranks.get(cat.id);
              if (rank) itemsInThisCat.sort((a,b) => rank.get(a.id)! - rank.get(b.id)!);
              if (itemsInThisCat.length === 0) return null;
              if (categoryPage && categorySort === 'name') {
                itemsInThisCat.sort((a, b) => (isAr ? a.nameAr : a.nameEn).localeCompare(isAr ? b.nameAr : b.nameEn, lang));
              } else if (categoryPage && (categorySort === 'price-up' || categorySort === 'price-down')) {
                const direction = categorySort === 'price-up' ? 1 : -1;
                itemsInThisCat.sort((a, b) => Number(Boolean(a.noPrice)) - Number(Boolean(b.noPrice)) || direction * (a.price - b.price));
              }
              // The offers strip sits after the second category of the full
              // menu, where a visitor scrolling the dishes meets it.
              const showOffersAfter =
                !isAsad && offersInsideMenu &&
                catIndex === Math.min(1, categoriesToDisplay.length - 1) &&
                selectedCategory === 'all' &&
                activeFilter === 'all' &&
                searchQuery.trim() === '';

              return (
                <React.Fragment key={cat.id}>
                <section
                  id={cat.id}
                  data-plan-id={cat.planKey}
                  data-deals-section={cat.id === DEALS_ID || undefined}
                  data-dish-shape={cat.planKey?.startsWith('auto:') ? collections?.[cat.planKey.slice(5) as keyof NonNullable<typeof collections>]?.shape : cat.id === 'smart-recent' && isAsad ? collections?.recent.shape : cat.deviceStyles?.photoShape}
                  data-category={categoryPage ? undefined : cat.id}
                  className="space-y-3 sm:space-y-6 sf-scroll-target"
                >
                  {/* Category Header with Scroll Reveal */}
                  {/* The title takes the room it needs and wraps; the switch keeps its own size beside it. */}
                  <div className="sf-category-heading flex items-end justify-between gap-x-3 gap-y-2 pb-2.5 sm:pb-3.5 border-b border-emerald-950/80">
                    <div className="min-w-0 flex-1">
                      {!categoryPage && <div className="flex items-baseline gap-2">
                        <span aria-hidden="true" className="w-2.5 h-2.5 shrink-0 self-center rounded-full bg-emerald-500 shadow-md shadow-emerald-500/50" />
                        <h2 className="min-w-0 text-xl sm:text-3xl font-black text-white tracking-tight leading-tight break-words">
                          {isAr ? cat.nameAr : cat.nameEn}
                        </h2>
                        <span className="shrink-0 text-xs text-amber-400 font-mono font-bold bg-stone-900/90 px-2 py-0.5 rounded-full border border-amber-500/30">
                          {itemsInThisCat.length}
                        </span>
                      </div>}
                      {(cat.descriptionAr || cat.descriptionEn) && (
                        <p className="text-xs sm:text-sm text-stone-300 mt-1.5">
                          {isAr ? cat.descriptionAr : cat.descriptionEn}
                        </p>
                      )}
                    </div>
                    {itemsInThisCat.length > 1 ? (
                      <SectionViewSwitch
                        isAr={isAr}
                        listed={sectionViews[cat.id] ? sectionViews[cat.id] === 'list' : visitorView === 'list' || configuredSectionStyle(cat) === 'list'}
                        onChange={(next) => setSectionViews((current) => ({ ...current, [cat.id]: next }))}
                      />
                    ) : null}
                  </div>

                  {!itemPage && !searchQuery.trim() && activeFilter === 'all' && cat.sectionBanner?.position === 'before' ? <SectionArtwork banner={cat.sectionBanner} lang={lang} /> : null}
                  <SectionDishes
                    layout={sectionLayout(cat, itemsInThisCat.length)}
                    dishes={itemsInThisCat}
                    lang={lang}
                    onSelect={(item) => openDish(item)}
                    eager={cat.id === firstSectionId ? FIRST_PHOTOS : 0}
                  />
                </section>
                {!itemPage && !searchQuery.trim() && activeFilter === 'all' && cat.sectionBanner?.position === 'after' ? <SectionArtwork banner={cat.sectionBanner} lang={lang} /> : null}
                {placements.get(cat.id)?.map(offer => <PromotionBanner key={offer.key} offer={offer} lang={lang} currency={RESTAURANT_INFO.currency} preview={preview} onSeeOffer={goToOffers} />)}
                {showOffersAfter ? <OffersStrip lang={lang} offers={stripOffers} /> : null}
                </React.Fragment>
              );
            })}

            {filteredItems.length === 0 && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-20 text-center space-y-4"
              >
                <div className="w-16 h-16 rounded-2xl bg-stone-900 text-stone-500 mx-auto flex items-center justify-center text-2xl font-bold border border-emerald-950">
                  !
                </div>
                <h3 className="text-lg font-bold text-white">
                  {isAr ? 'لم نعثر على أصناف مطابقة للبحث' : 'No menu items match your search'}
                </h3>
                <p className="text-stone-400 text-xs sm:text-sm max-w-sm mx-auto">
                  {isAr
                    ? 'جرب البحث بكلمة أخرى مثل "شاورما" أو "بروستد" أو اختر قسم "جميع الأقسام".'
                    : 'Try another keyword like "shawarma" or "broasted", or reset filters.'}
                </p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                    setActiveFilter('all');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 text-stone-950 font-black text-xs hover:bg-amber-400 transition-colors shadow-lg shadow-amber-500/20"
                >
                  {isAr ? 'إعادة ضبط البحث' : 'Reset Search'}
                </button>
              </motion.div>
            )}
          </div>
        </div>
      </>
    ),
    offers: offersInsideMenu || stripOffers.length === 0 ? null : (
      <div id={isAsad ? "asad-offers" : undefined} className="sf-scroll-target max-w-[1400px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-10">
        <OffersStrip lang={lang} offers={stripOffers} />
      </div>
    ),
    reviews: (
      <>
        {/* 6. Customer Reviews Section with Scroll Reveal */}
        <CustomerReviewsSection lang={lang} />
      </>
    ),
    location: cloudKitchenMode ? null : (
      <>
        {/* 7. Google Maps & Location Section (Positioned at bottom before footer) */}
        <GoogleLocationSection lang={lang} />
      </>
    ),
  };

  const effectiveTone = v5Theme
    ? customColors.page
      ? tone
      : v5Theme.tone
    : isAsad && !customColors.page
      ? 'light'
      : tone;

  return (
    <SabahDataProvider
      value={{ info: RESTAURANT_INFO, categories: MENU_CATEGORIES, items: MENU_ITEMS, logoUrl, slides, qrDataUri, offers, itemHref: catalogueNavigation ? itemHref : undefined }}
    >
    <div
      className="sf-root min-h-screen pb-24 md:pb-0 bg-[var(--sf-ink-070b08)] text-stone-100 flex flex-col font-sans selection:bg-amber-500 selection:text-stone-950"
      id={isAsad ? 'asad-home' : 'noriva-home'}
      data-asad-menu={isAsad && !v5Theme ? '' : undefined}
      data-v5-theme={v5Theme?.key}
      data-card-style={v5Theme ? storefrontConfig.cardStyle : undefined}
      data-button-style={v5Theme ? storefrontConfig.buttonStyle : undefined}
      data-has-bottom-dock={v5Theme && storefrontConfig.mobileNavigation ? '' : undefined}
      data-category-directory={hasStorefront ? '' : undefined}
      data-menu-tone={effectiveTone}
      data-image-shape={imageShape}
      data-storefront-preset={storefrontConfig.preset}
      data-dish-effect={dishEffect}
      data-background={backgroundStyle}
      data-custom-page={customColors.page ? '' : undefined}
      data-custom-card={customColors.card ? '' : undefined}
      data-custom-price={customColors.price ? '' : undefined}
      style={norivaThemeCssVars(v5Theme, brandColors) as React.CSSProperties}
    >
      {/* Entrance animations start hidden and are revealed by script. With
          scripting off, reveal everything at once so the menu is still read. */}
      <noscript>
        <style>{'[data-profile-root] [style*="opacity:0"]{opacity:1!important;transform:none!important}'}</style>
      </noscript>
      
      {/* 1. Navbar */}
      <Navbar
        lang={lang}
        homeHref={categoryPage || detailItem ? homeHref : undefined}
        searchHref={isAsad ? `${detailItem ? homeHref : ''}#asad-menu-search` : undefined}
        branchSelector={(hasDirectBranches || ((isAsad || Boolean(v5Theme)) && storefrontConfig.branchSelection)) && branches?.length && !cloudKitchenMode ? (
          <label className="asad-branch-select">
            {isAr ? 'الفرع' : 'Branch'}
            <select disabled={preview || !controlsReady} value={branchKey ?? ''} onChange={(event) => {
              const key = event.target.value;
              const path = key ? `/b/${encodeURIComponent(key)}` : '';
              router.push(`${catalogueRoot}${path}?lang=${lang}`);
            }}>
              <option value="">{isAr ? 'المنيو العام' : 'General menu'}</option>
              {branches.map(({ key, nameAr, nameEn }) => <option key={key} value={key}>{isAr ? nameAr : nameEn ?? nameAr}</option>)}
            </select>
          </label>
        ) : undefined}
        onToggleLang={toggleLanguage}
        cartCount={totalCartCount}
        bump={addedCount}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenQr={() => {
          if (!cloudKitchenMode) setIsQrOpen(true);
        }}
        onOpenCalories={() => setIsCaloriesOpen(true)}
      />

      <p className="sr-only" aria-live="polite" data-added-announcement>
        {addedNotice}
      </p>

      <main className="flex-1">
        {categoryPage || detailItem ? (
          <>
            <nav className="asad-catalogue-breadcrumb" aria-label={isAr ? 'مسار التنقل' : 'Breadcrumb'}>
              <Link href={`${homeHref}#menu-section`}>{isAr ? 'المنيو' : 'Menu'}</Link>
              {detailItem && currentCategory ? <Link href={categoryHref(currentCategory.id)!} prefetch={false}>{isAr ? currentCategory.nameAr : currentCategory.nameEn}</Link> : null}
            </nav>
            {detailItem ? (
              <ItemCustomizeModal
                key={detailItem.id}
                inline
                lang={lang}
                item={detailItem}
                onClose={() => {}}
                onAddToCart={handleAddToCart}
                onQuickAdd={quickAdd}
                onOpenDish={(dish) => router.push(itemHref(dish.id))}
              />
            ) : (
              <>
                {currentCategory?.image ? <img className="asad-category-cover" src={currentCategory.image} alt="" decoding="async" /> : null}
                <h1 className="asad-catalogue-title">{isAr ? currentCategory?.nameAr : currentCategory?.nameEn}</h1>
                {sections.menu}
              </>
            )}
          </>
        ) : sectionOrder.map((key) => (
          <React.Fragment key={key}>
            {key === sectionOrder[0] ? pageBanners['top'] : null}
            {key === 'location' ? pageBanners['before-location'] : null}
            {isAsad && storefrontConfig.catering && key === 'location' ? <AsadCatering lang={lang} whatsapp={RESTAURANT_INFO.whatsappNumber} /> : null}
            {key === 'hero' && customNav && navConfig.position === 'before-hero' ? customCategoryRail : null}
            {sections[key] ?? null}
            {key === 'hero' && customNav && navConfig.position === 'after-hero' ? customCategoryRail : null}
            {key === 'hero' ? pageBanners['after-hero'] : null}
            {key === 'hero' && loyalty ? <LoyaltyWallet key={publicId} {...{ publicId, loyalty, isAr, preview }} /> : null}
            {key === 'menu' ? pageBanners['after-menu'] : null}
          </React.Fragment>
        ))}
      </main>

      {/* Offers sign-up, when the restaurant collects it. */}
      {!preview && publicId && RESTAURANT_INFO.offersSignup ? (
        <OffersSignup
          lang={lang}
          publicId={publicId}
          restaurantNameAr={RESTAURANT_INFO.nameAr}
          restaurantNameEn={RESTAURANT_INFO.nameEn}
        />
      ) : null}

      {pageBanners['bottom']}
      {/* 8. Footer */}
      <Footer
        lang={lang}
        topHref={categoryPage || detailItem ? '#asad-home' : undefined}
        categoryHref={isAsad && !preview ? (id) => categoryHref(id) ?? `${homeHref}#${encodeURIComponent(id)}` : undefined}
        onOpenQr={() => {
          if (!cloudKitchenMode) setIsQrOpen(true);
        }}
      />

      {v5Theme && storefrontConfig.mobileNavigation ? (
        <GlobalBottomNav
          lang={lang}
          activeTab={selectedCategory === 'all' ? 'home' : 'menu'}
          hasOffers={Boolean(offersHref)}
          cartCount={totalCartCount}
          onGoHome={() => {
            setSelectedCategory('all');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onGoMenu={() => {
            document.getElementById('menu-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          onGoOffers={() => {
            if (offersHref) {
              const targetId = offersHref.replace(/^#/, '');
              document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenMore={() => setUtilityTab('more')}
        />
      ) : isAsad ? (storefrontConfig.mobileNavigation ? (
        <AsadMobileNav lang={lang} homeHref={categoryPage || detailItem ? homeHref : undefined} offersHref={offersHref && (categoryPage || detailItem) ? `${homeHref}${offersHref}` : offersHref} cartCount={totalCartCount} onOpenCart={() => setIsCartOpen(true)} />
      ) : null) : (
      <div
        data-dock="mobile"
        className="fixed inset-x-3 z-30 md:hidden flex items-center gap-1.5 p-1.5 rounded-[1.25rem] bg-black/55 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/60"
        style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        {totalCartCount > 0 ? (
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsCartOpen(true)}
            className="flex-1 h-12 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-400 text-stone-950 font-black text-sm border border-amber-300 flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 stroke-[2.5]" />
              <span>{isAr ? 'عرض الطلب' : 'View Order'}</span>
              <span className="w-5 h-5 rounded-full bg-emerald-950 text-amber-300 text-xs flex items-center justify-center font-black border border-amber-400">
                {totalCartCount}
              </span>
            </div>
            <span className="tabular-nums">
              {formatAmount(totalCartPrice, RESTAURANT_INFO.currency)} {currencyUnit(RESTAURANT_INFO.currency, isAr)}
            </span>
          </motion.button>
        ) : !requiresBranch && !RESTAURANT_INFO.delivery.directOrder?.enabled && RESTAURANT_INFO.whatsappNumber ? (
          <motion.a data-event="contact_whatsapp"
            whileTap={{ scale: 0.95 }}
            href={`https://wa.me/${RESTAURANT_INFO.whatsappNumber}?text=${encodeURIComponent(
              `السلام عليكم، أود الطلب من ${RESTAURANT_INFO.nameAr}`
            )}`}
            target="_blank"
            rel="noreferrer"
            className="flex-1 h-12 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm border border-emerald-400/40 flex items-center justify-center gap-2 transition-all"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>{isAr ? 'اطلب سريعاً عبر واتساب' : 'Order via WhatsApp'}</span>
          </motion.a>
        ) : (
          <span className="flex-1" />
        )}

        {RESTAURANT_INFO.phone ? (
        <a data-event="contact_phone"
          href={`tel:${RESTAURANT_INFO.phone}`}
          aria-label={isAr ? 'اتصال' : 'Call'}
            className="w-12 h-12 rounded-2xl bg-stone-900 border border-emerald-500/40 text-amber-400 flex items-center justify-center shrink-0"
          title="اتصال هاتفي"
        >
          <Phone className="w-5 h-5" />
        </a>
        ) : null}
      </div>

      )}

      {/* Scroll to Top floating button on desktop */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="hidden md:flex fixed bottom-6 left-6 rtl:left-6 ltr:right-6 z-30 w-11 h-11 rounded-full bg-stone-900/90 hover:bg-stone-850 border border-emerald-500/40 text-amber-400 items-center justify-center shadow-xl transition-all cursor-pointer"
            title={isAr ? 'العودة للأعلى' : 'Scroll to top'}
          >
            <ArrowUp className="w-4 h-4 stroke-[2.5]" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* 9. Modals & Drawers */}
      <CaloriesTableModal
        isOpen={isCaloriesOpen}
        onClose={() => setIsCaloriesOpen(false)}
        lang={lang}
      />

      <ComboBuilderModal
        isOpen={isComboOpen}
        onClose={() => setIsComboOpen(false)}
        items={MENU_ITEMS}
        categories={MENU_CATEGORIES}
        currency={RESTAURANT_INFO.currency}
        lang={lang}
        onAddComboItems={(picked) => {
          for (const dish of picked) quickAdd(dish);
          setIsCartOpen(true);
        }}
      />

      <CustomerUtilityModal
        openTab={utilityTab}
        onClose={() => setUtilityTab(null)}
        onChangeTab={(next) => setUtilityTab(next)}
        lang={lang}
        publicId={publicId}
        restaurantInfo={RESTAURANT_INFO}
        branches={branches}
        activeBranchKey={branchKey}
        deliveryChannels={deliveryChannels}
        favoriteItems={favoriteItems}
        favoritesEnabled={storefrontConfig.favoritesEnabled}
        onToggleFavorite={toggleFavorite}
        onOpenDish={openDish}
        onOpenCalories={() => setIsCaloriesOpen(true)}
        onOpenQr={() => setIsQrOpen(true)}
        cloudKitchenMode={cloudKitchenMode}
      />

      <ItemCustomizeModal
        // A fresh sheet per dish: choices made on one never carry to the next.
        key={panel?.dish ? JSON.stringify([panel.dish.id, panel.dish.choices]) : activeItemForCustomization?.id ?? 'none'}
        item={panel?.dish ?? activeItemForCustomization}
        lang={lang}
        onClose={panel?.dish ? panel.close : () => setActiveItemForCustomization(null)}
        onAddToCart={handleAddToCart}
        onQuickAdd={quickAdd}
        onOpenDish={openSuggested}
      />

      <CartDrawer
        key={panel?.delivery ? 'delivery-preview' : 'cart'}
        deliveryPreview={panel?.delivery}
        previewKm={panel?.km}
        isOpen={isCartOpen || !!panel?.delivery}
        onClose={panel?.delivery ? panel.close : () => setIsCartOpen(false)}
        lang={lang}
        cart={!cart.length && sampleDish ? [{
          item: sampleDish, quantity: 1, unitPrice: sampleDish.price, totalPrice: sampleDish.price,
          cartItemId: 'preview-only',
        }] : cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        onQuickAdd={quickAdd}
        onOpenDish={openSuggested}
        publicId={publicId}
        preview={preview}
        requiresBranch={requiresBranch}
        checkoutScope={hasStorefront && (branchKey || catalogueNavigation) ? { branchKey, menuKey } : undefined}
      />

      <QrCodeModal
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        lang={lang}
      />

      {/* Offers to install the menu as an app on the visitor's device. */}
      {!preview && publicId ? (
        <InstallPrompt
          lang={lang}
          publicId={publicId}
          engaged={dishOpened || totalCartCount > 0}
          hidden={isCartOpen || activeItemForCustomization !== null || isQrOpen || isCaloriesOpen}
        />
      ) : null}

      {/* The original templates retain their welcome message. */}
      {publicId && showPopup && popupOffer ? (
        <PromotionPopup key={popupOffer.key} offer={popupOffer} lang={lang} currency={RESTAURANT_INFO.currency} scope={publicId} preview={preview}
          onSeeOffer={() => { if ('dish' in popupOffer && popupOffer.dish) openDish(popupOffer.dish as MenuItem); else goToOffers(); }} />
      ) : null}
      {publicId && !isAsad && !showPopup ? (
        <WelcomeGreeting
          key={panel?.welcome ? welcome?.url : 'welcome'}
          previewFigure={panel?.welcome}
          lang={lang}
          publicId={publicId}
          nameAr={RESTAURANT_INFO.nameAr}
          nameEn={RESTAURANT_INFO.nameEn}
          figure={welcome}
        />
      ) : null}

    </div>
    </SabahDataProvider>
  );
}

/** The height of the sticky bars (header and category rail) a scroll target must clear, plus a little air. */
function stickyOffset(): number {
  const bars = Array.from(document.querySelectorAll<HTMLElement>('[data-sticky-bar]')).filter(bar => getComputedStyle(bar).position === 'sticky' || getComputedStyle(bar).position === 'fixed');
  const bottom = Math.max(0, ...bars.map((bar) => bar.getBoundingClientRect().height + (parseFloat(getComputedStyle(bar).top) || 0)));
  return Math.ceil(bottom) + 12;
}

/** The same threshold the platform used before: below it, scrolling wins. */
const MENU_SEARCH_THRESHOLD = 6;

/**
 * A visitor's switch between photo cards and a list for one section. Both
 * states are labelled, and the active one says so to a screen reader too.
 */
function SectionViewSwitch({
  isAr,
  listed,
  onChange,
}: {
  isAr: boolean;
  listed: boolean;
  onChange: (next: 'cards' | 'list') => void;
}) {
  const button = (active: boolean) =>
    `px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer ${
      active ? 'bg-emerald-500 text-stone-950' : 'text-stone-300 hover:text-white'
    }`;
  return (
    <div role="group" aria-label={isAr ? 'طريقة عرض القسم' : 'How this section is shown'} className="flex shrink-0 gap-0.5 rounded-xl border border-emerald-950 bg-stone-900/80 p-0.5">
      <button type="button" aria-pressed={!listed} className={button(!listed)} onClick={() => onChange('cards')} data-section-view="cards">
        {isAr ? 'بطاقات' : 'Cards'}
      </button>
      <button type="button" aria-pressed={listed} className={button(listed)} onClick={() => onChange('list')} data-section-view="list">
        {isAr ? 'قائمة' : 'List'}
      </button>
    </div>
  );
}

function subscribeSectionDevice(callback: () => void) {
  window.addEventListener('resize', callback);
  return () => window.removeEventListener('resize', callback);
}
function currentSectionDevice(): SectionDevice { return sectionDevice(window.innerWidth); }
function serverSectionDevice(): SectionDevice { return 'mobile'; }

function SectionArtwork({ banner, lang }: { banner: NonNullable<MenuCategory['sectionBanner']>; lang: Language }) {
  return (
    <figure className="sf-section-artwork" data-section-banner={banner.position}>
      <img src={banner.image} srcSet={banner.srcSet} sizes="(min-width: 1400px) 1400px, 100vw" alt={lang === 'ar' ? banner.altAr : banner.altEn} loading="lazy" decoding="async" />
    </figure>
  );
}
