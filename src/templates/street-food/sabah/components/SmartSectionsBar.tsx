'use client';

import React, { useMemo } from 'react';
import { Award, Flame, Heart, Plus, Sparkles, Tag, Users, UtensilsCrossed } from 'lucide-react';
import { currencyUnit, formatAmount } from '../money';
import type { MenuCategory, MenuItem } from '../data/menuData';
import type { StorefrontConfig } from '../storefront-config';
import { SectionDishes } from './SectionDishes';
import { resolveSectionLayout } from '../section-layout';
import type { Language } from '../types';

interface SmartShelf {
  id: string;
  titleAr: string;
  titleEn: string;
  badgeAr: string;
  badgeEn: string;
  icon: React.ReactNode;
  items: MenuItem[];
  targetCategoryId?: string;
}

const FAMILY_REGEX = /(عائلي|عائلية|عزائم|ولائم|بوكس|مشاركة|family|sharing|feast|box|platter)/i;

export function SmartSectionsBar({
  themed = true, recentCategory = false,
  items,
  categories,
  currency,
  lang,
  config,
  favorites,
  onToggleFavorite,
  onSelectItem,
  onJumpCategory,
  onOpenComboBuilder,
}: {
  themed?: boolean;
  recentCategory?: boolean;
  items: MenuItem[];
  categories: MenuCategory[];
  currency: string;
  lang: Language;
  config: StorefrontConfig;
  favorites: string[];
  onToggleFavorite: (itemId: string) => void;
  onSelectItem: (item: MenuItem) => void;
  onJumpCategory: (categoryId: string) => void;
  onOpenComboBuilder?: () => void;
}) {
  const isAr = lang === 'ar';

  const shelves = useMemo<SmartShelf[]>(() => {
    const available = items.filter((i) => !i.isUnavailable);
    const out: SmartShelf[] = [];
    const usedIds = new Set<string>();

    const takeDistinct = (list: MenuItem[], limit: number, allowOverlapIfEmpty = false) => {
      const fresh = list.filter((i) => !usedIds.has(i.id));
      const picked = fresh.length > 0 ? fresh.slice(0, limit) : allowOverlapIfEmpty ? list.slice(0, limit) : [];
      for (const item of picked) usedIds.add(item.id);
      return picked;
    };

    if (config.todaysOffersSection) {
      const offerItems = takeDistinct(
        available.filter((i) => Boolean(i.sale) || Boolean(i.isOffer)),
        8,
        true,
      );
      if (offerItems.length > 0) {
        out.push({
          id: 'smart-offers',
          titleAr: 'مختارات التوفير',
          titleEn: 'Savings picks',
          badgeAr: 'عرض',
          badgeEn: 'Deal',
          icon: <Tag className="w-4 h-4 text-amber-500" aria-hidden="true" />,
          items: offerItems,
        });
      }
    }

    if (themed && config.popularSection) {
      const popular = takeDistinct(
        available.filter((i) => i.isPopular),
        8,
      );
      if (popular.length > 0) {
        out.push({
          id: 'smart-popular-shelf',
          titleAr: 'الأكثر طلباً',
          titleEn: 'Most Popular',
          badgeAr: 'الأكثر طلباً',
          badgeEn: 'Popular',
          icon: <Flame className="w-4 h-4 text-orange-500" aria-hidden="true" />,
          items: popular,
        });
      }
    }

    if (config.newItemsSection && !recentCategory) {
      const newest = takeDistinct(
        available.filter((i) => i.isNew),
        8, !!config.collectionLayouts,
      );
      if (newest.length > 0) {
        out.push({
          id: 'smart-new-shelf',
          titleAr: config.collectionLayouts ? 'جديدنا' : 'جديد عندنا',
          titleEn: 'New Arrivals',
          badgeAr: 'جديد',
          badgeEn: 'New',
          icon: <Sparkles className="w-4 h-4 text-amber-400" aria-hidden="true" />,
          items: newest,
        });
      }
    }

    if (config.chefsPickSection) {
      const picks = takeDistinct(
        available.filter((i) => Boolean(i.image) && (Boolean(i.descriptionAr) || Boolean(i.descriptionEn) || i.isPopular)),
        6, !!config.collectionLayouts,
      );
      if (config.collectionLayouts ? picks.length > 0 : picks.length >= 2 && out.length < 3) {
        out.push({
          id: 'smart-chefs-pick',
          titleAr: 'اختيارات الشيف',
          titleEn: 'Chef’s Picks',
          badgeAr: 'اختيار الشيف',
          badgeEn: 'Chef’s Pick',
          icon: <Award className="w-4 h-4 text-emerald-500" aria-hidden="true" />,
          items: picks,
        });
      }
    }

    if (themed && config.familyMealsSection) {
      const familyCat = categories.find(
        (c) => FAMILY_REGEX.test(c.nameAr) || FAMILY_REGEX.test(c.nameEn),
      );
      const familyItems = takeDistinct(
        available.filter(
          (i) =>
            (familyCat && i.categoryId === familyCat.id) ||
            FAMILY_REGEX.test(i.nameAr) ||
            FAMILY_REGEX.test(i.nameEn),
        ),
        8,
      );
      if (familyItems.length > 0) {
        out.push({
          id: 'smart-family-meals',
          titleAr: 'الوجبات العائلية والمشاركة',
          titleEn: 'Family & Sharing Meals',
          badgeAr: 'عائلي',
          badgeEn: 'Family',
          icon: <Users className="w-4 h-4 text-sky-500" aria-hidden="true" />,
          items: familyItems,
          targetCategoryId: familyCat?.id,
        });
      }
    }

    return out;
  }, [items, categories, config, themed, recentCategory]);

  if (shelves.length === 0 && !onOpenComboBuilder) return null;

  return (
    <div className="v5-smart-sections" data-v5-smart-sections="">
      {themed && config.comboBuilderEnabled && onOpenComboBuilder && items.length >= 3 ? (
        <div
          className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border shadow-md"
          style={{
            background:
              'linear-gradient(135deg, color-mix(in srgb, var(--brand-color-primary, #0b203d) 82%, #090d16), color-mix(in srgb, var(--brand-color-secondary, #174575) 75%, #090d16))',
            color: '#ffffff',
            borderColor: 'rgba(255, 255, 255, 0.22)',
          }}
          data-v5-combo-cta=""
        >
          <div className="min-w-0 flex-1 space-y-1">
            <span
              className="inline-block text-[11px] font-extrabold tracking-wide px-2.5 py-0.5 rounded-full"
              style={{
                background: 'rgba(0, 0, 0, 0.28)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.22)',
              }}
            >
              {isAr ? 'كومبو على ذوقك' : 'Build Your Own Combo'}
            </span>
            <h3 className="text-base sm:text-lg font-black leading-snug" style={{ color: '#ffffff' }}>
              {isAr ? 'كوّن وجبتك المتكاملة بخطوات سريعة' : 'Customize your main, side & drink in 3 taps'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onOpenComboBuilder}
            className="v5-btn px-4 py-2.5 text-sm font-black cursor-pointer shrink-0 shadow-sm"
            style={{
              background: '#ffffff',
              color: '#0f172a',
            }}
          >
            {isAr ? 'ابدأ تكوين الكومبو' : 'Build Combo'}
          </button>
        </div>
      ) : null}

      {shelves.map((shelf) => {
        const layouts = config.collectionLayouts;
        const view = shelf.id === 'smart-offers' ? layouts?.savings
          : shelf.id === 'smart-chefs-pick' ? layouts?.chef
          : shelf.id === 'smart-new-shelf' ? layouts?.recent : undefined;
        return (
        <section key={shelf.id} aria-labelledby={`${shelf.id}-heading`} data-smart-shelf={shelf.id} data-dish-shape={view?.shape}>
          <div className="v5-smart-section__head">
            <h2 id={`${shelf.id}-heading`} className="v5-smart-section__title">
              {shelf.icon}
              <span>{isAr ? shelf.titleAr : shelf.titleEn}</span>
            </h2>
            {shelf.targetCategoryId ? (
              <button
                type="button"
                className="v5-smart-section__all"
                onClick={() => onJumpCategory(shelf.targetCategoryId!)}
              >
                {isAr ? 'عرض الكل ←' : 'View all →'}
              </button>
            ) : null}
          </div>

          {view && view.layout !== 'auto' ? (
            <SectionDishes layout={resolveSectionLayout(view.layout, 'grid', shelf.items.length)}
              dishes={shelf.items} lang={lang} onSelect={onSelectItem}/>
          ) : <div className="v5-smart-carousel hide-scrollbar">
            {shelf.items.map((item) => {
              const name = isAr ? item.nameAr : item.nameEn;
              const isFav = favorites.includes(item.id);
              return (
                <article key={`${shelf.id}-${item.id}`} className="v5-smart-card">
                  <div className="v5-smart-card__media">
                    {item.image ? (
                      <img
                        src={item.image}
                        srcSet={item.imageSrcSet}
                        sizes="200px"
                        alt={name}
                        loading="lazy"
                        decoding="async"
                        onClick={() => onSelectItem(item)}
                        style={{ cursor: 'pointer' }}
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center opacity-40"
                        onClick={() => onSelectItem(item)}
                        style={{ cursor: 'pointer' }}
                      >
                        <UtensilsCrossed className="w-7 h-7" />
                      </div>
                    )}
                    <span
                      className="absolute top-2 start-2 text-[10px] font-black px-2 py-0.5 rounded-full"
                      style={{
                        background: 'var(--v5-badge-bg, var(--brand-color-accent, #d9a438))',
                        color: 'var(--v5-badge-fg, var(--brand-color-on-accent, #0b203d))',
                      }}
                    >
                      {item.sale ? `-${item.sale.percent}%` : isAr ? shelf.badgeAr : shelf.badgeEn}
                    </span>
                    {config.favoritesEnabled ? (
                      <button
                        type="button"
                        aria-label={isAr ? `حفظ ${name} في المفضلة` : `Favorite ${name}`}
                        aria-pressed={isFav}
                        onClick={() => onToggleFavorite(item.id)}
                        className="absolute top-2 end-2 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>
                    ) : null}
                  </div>

                  <div className="v5-smart-card__body">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="v5-smart-card__name text-start bg-transparent border-0 p-0 cursor-pointer"
                      style={{ color: 'inherit' }}
                    >
                      {name}
                    </button>
                    {(isAr ? item.descriptionAr : item.descriptionEn) && (
                      <p className="sf-dish-description text-xs opacity-80">{isAr ? item.descriptionAr : item.descriptionEn}</p>
                    )}
                    {item.calories ? (
                      <span className="text-[11px] opacity-70 tabular-nums">
                        {item.calories} {isAr ? 'سعرة' : 'kcal'}
                      </span>
                    ) : null}
                    <div className="v5-smart-card__foot">
                      <div className="flex flex-col leading-tight">
                        {item.sale ? (
                          <span className="text-[11px] line-through opacity-60 tabular-nums">
                            {formatAmount(item.sale.originalPrice, currency)}
                          </span>
                        ) : null}
                        <span className="sf-price text-sm font-black tabular-nums">
                          {formatAmount(item.price, currency)} {currencyUnit(currency, isAr)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="v5-add-circle"
                        aria-label={`${isAr ? 'إضافة' : 'Add'} ${name}`}
                        onClick={() => onSelectItem(item)}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>}
        </section>
      );})}
    </div>
  );
}
