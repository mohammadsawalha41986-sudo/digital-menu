'use client';

import React from 'react';
import { Search, X, Flame, Sparkles, Star, LayoutGrid, List, Activity } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Language } from '../types';
import { parseMenuBudget, type QuickMenuFilter } from '../quick-menu-filter';

interface MenuSearchAndFilterProps {
  lang: Language;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  activeFilter: QuickMenuFilter;
  onFilterChange: (filter: QuickMenuFilter) => void;
  maxPrice: string;
  onMaxPriceChange: (value: string) => void;
  currencyLabel: string;
  resultCount: number;
  viewMode: 'grid' | 'list';
  onToggleViewMode: (mode: 'grid' | 'list') => void;
  onOpenCaloriesModal: () => void;
  /** Short menus are faster to scroll than to search. */
  showSearch: boolean;
  /** Dishes on offer right now, shown on the offers tab. */
  offerCount?: number;
}

export const MenuSearchAndFilter: React.FC<MenuSearchAndFilterProps> = ({
  lang,
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  maxPrice,
  onMaxPriceChange,
  currencyLabel,
  resultCount,
  viewMode,
  onToggleViewMode,
  onOpenCaloriesModal,
  showSearch,
  offerCount,
}) => {
  const isAr = lang === 'ar';

  return (
    <div className="py-2.5 sm:py-5 border-b border-emerald-950/80 bg-[var(--sf-ink-0e140f)]/70 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2.5 sm:space-y-4">
        
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 sm:gap-3">
          
          {/* Search Input Box — offered only when the menu is long enough to need it */}
          {showSearch ? (
          <div className="relative flex-1 max-w-lg" data-menu-search>
            <Search className="w-4 h-4 text-emerald-400 absolute right-3.5 rtl:right-3.5 ltr:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label={isAr ? 'ابحث في المنيو' : 'Search the menu'}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={isAr ? 'ابحث عن صنف...' : 'Search the menu...'}
              className="w-full bg-stone-950/90 border border-emerald-900/60 rounded-xl py-2.5 rtl:pr-10 rtl:pl-10 ltr:pl-10 ltr:pr-10 text-sm text-white placeholder-stone-400 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400 transition-colors shadow-inner"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={isAr ? 'مسح' : 'Clear'}
                onClick={() => onSearchChange('')}
                className="absolute end-0.5 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center text-stone-400 hover:text-white rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
          ) : (
            // Holds the filters to the end of the row on wide screens; below
            // that the row stacks, and an empty item would only add a gap.
            <div className="hidden lg:block flex-1" />
          )}

          {/* Quick Filter Buttons & View Mode Controls */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 sm:gap-y-2 justify-between lg:justify-end">
            
            {/* Filter buttons */}
            <div className="flex min-w-0 max-w-full items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                data-menu-filter
                aria-pressed={activeFilter === 'all'}
                onClick={() => onFilterChange('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${
                  activeFilter === 'all'
                    ? 'bg-stone-100 text-stone-950 border-white shadow-sm'
                    : 'bg-stone-900/80 hover:bg-stone-850 text-stone-300 border-emerald-950'
                }`}
              >
                {isAr ? 'الكل' : 'All'}
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                data-menu-filter
                aria-pressed={activeFilter === 'popular'}
                onClick={() => onFilterChange('popular')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border ${
                  activeFilter === 'popular'
                    ? 'bg-amber-500 text-stone-950 border-amber-300 shadow-sm shadow-amber-500/20'
                    : 'bg-stone-900/80 hover:bg-stone-850 text-stone-300 border-emerald-950'
                }`}
              >
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span>{isAr ? 'مختارات المطعم' : 'Featured'}</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                data-menu-filter
                aria-pressed={activeFilter === 'offers'}
                onClick={() => onFilterChange('offers')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border ${
                  activeFilter === 'offers'
                    ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white border-emerald-300 shadow-sm shadow-emerald-500/20'
                    : 'bg-stone-900/80 hover:bg-stone-850 text-stone-300 border-emerald-950'
                }`}
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>{isAr ? 'عروض التوفير' : 'Value Combos'}</span>
                {offerCount ? (
                  <span className="font-mono text-amber-300" data-offer-count>
                    ({offerCount})
                  </span>
                ) : null}
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                data-menu-filter
                aria-pressed={activeFilter === 'spicy'}
                onClick={() => onFilterChange('spicy')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 border ${
                  activeFilter === 'spicy'
                    ? 'bg-red-600 text-white border-red-400 shadow-sm'
                    : 'bg-stone-900/80 hover:bg-stone-850 text-stone-300 border-emerald-950'
                }`}
              >
                <Flame className="w-3 h-3 text-red-400" />
                <span>{isAr ? 'حار' : 'Spicy'}</span>
              </motion.button>
              {([
                ['new', isAr ? 'جديد عندنا' : 'New dishes'],
                ['budget', isAr ? 'حسب السعر' : 'By price'],
              ] as const).map(([filter, label]) => (
                <motion.button
                  key={filter}
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  data-menu-filter
                  aria-pressed={activeFilter === filter}
                  onClick={() => onFilterChange(filter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border ${activeFilter === filter ? 'bg-stone-100 text-stone-950 border-white shadow-sm' : 'bg-stone-900/80 text-stone-300 border-emerald-950'}`}
                >{label}</motion.button>
              ))}
            </div>

            {/* Separator */}
            <div className="hidden sm:block w-px h-6 bg-emerald-950" />

            {/* View Mode Toggle & Calorie Table Trigger */}
            <div className="flex items-center gap-1.5">
              
              {/* Calorie Guide Button */}
              <motion.button
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.95 }}
                onClick={onOpenCaloriesModal}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                title={isAr ? 'عرض جدول السعرات المعتمد' : 'View Calorie Guide'}
              >
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isAr ? 'جدول السعرات' : 'Calories'}</span>
              </motion.button>

              {/* Grid / List View Toggle */}
              <div className="flex items-center bg-stone-900 border border-emerald-950 rounded-xl p-0.5">
                <button
                  onClick={() => onToggleViewMode('grid')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-stone-400 hover:text-white'
                  }`}
                  title={isAr ? 'عرض الشبكة الكبيرة' : 'Grid View'}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onToggleViewMode('list')}
                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                    viewMode === 'list'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-stone-400 hover:text-white'
                  }`}
                  title={isAr ? 'عرض القائمة الكلاسيكية' : 'Compact List View'}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

            </div>

          </div>

        </div>

        {activeFilter === 'budget' && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-300">
            <label className="flex items-center gap-2">
              {isAr ? 'أقصى سعر معروض' : 'Maximum displayed price'}
              <input
                type="text"
                inputMode="decimal"
                maxLength={12}
                value={maxPrice}
                onChange={(event) => onMaxPriceChange(event.target.value)}
                aria-invalid={parseMenuBudget(maxPrice) === null}
                className="w-24 rounded-lg border border-emerald-900 bg-stone-950 px-2 py-2 text-white"
              />
              {currencyLabel}
            </label>
            <span>{isAr ? 'قبل الإضافات والخيارات' : 'Before options and add-ons'}</span>
            {parseMenuBudget(maxPrice) === null && (
              <span role="alert" className="text-amber-300">{isAr ? 'أدخل مبلغًا صحيحًا' : 'Enter a valid amount'}</span>
            )}
          </div>
        )}

        {/* Results Count Line */}
        <div className="flex items-center justify-between text-xs text-stone-400 sm:pt-1">
          <span className="text-emerald-300/80 font-medium" role="status">
            {isAr ? `${resultCount} نتيجة` : `${resultCount} ${resultCount === 1 ? 'result' : 'results'}`}
          </span>
        </div>

      </div>
    </div>
  );
};
