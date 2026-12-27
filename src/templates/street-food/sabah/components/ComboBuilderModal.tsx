'use client';

import React, { useMemo, useState } from 'react';
import { Check, CupSoda, Sparkles, UtensilsCrossed, X, Salad } from 'lucide-react';
import { currencyUnit, formatAmount } from '../money';
import { minorUnitDigits } from '@/lib/money';
import { isSimpleComboItem, recommendMealSet } from '../meal-recommendation';
import type { MenuCategory, MenuItem } from '../data/menuData';
import type { Language } from '../types';

const DRINK_REGEX = /(مشروب|عصير|قهوة|شاي|ماء|بيبسي|كولا|لبن|drink|juice|beverage|coffee|tea|soda|water)/i;
const SIDE_REGEX = /(سلطة|مقبل|بطاطس|صوص|حمص|متبل|خبز|إضاف|جانبي|أرز|جريش|سليق|salad|side|fries|appetizer|sauce|dip|extra|rice|soup)/i;

/**
 * Interactive Combo Builder (§9).
 *
 * Groups the restaurant's REAL available menu items into Main, Side, and Drink
 * steps based on category role or bilingual names — never inventing dishes or
 * fake prices. Each selected item is added to the cart at its exact real price.
 */
export function ComboBuilderModal({
  isOpen,
  onClose,
  items,
  categories,
  currency,
  lang,
  onAddComboItems,
}: {
  isOpen: boolean;
  onClose: () => void;
  items: MenuItem[];
  categories: MenuCategory[];
  currency: string;
  lang: Language;
  onAddComboItems: (selected: MenuItem[]) => void;
}) {
  const isAr = lang === 'ar';
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [mainId, setMainId] = useState<string | null>(null);
  const [sideId, setSideId] = useState<string | null>(null);
  const [drinkId, setDrinkId] = useState<string | null>(null);
  const [budget, setBudget] = useState('');
  const [sets, setSets] = useState(1);
  const [suggested, setSuggested] = useState(false);

  const buckets = useMemo(() => {
    const available = items.filter(isSimpleComboItem);
    const catById = new Map(categories.map((c) => [c.id, c]));

    const drinks: MenuItem[] = [];
    const sides: MenuItem[] = [];
    const mains: MenuItem[] = [];

    for (const item of available) {
      const cat = catById.get(item.categoryId);
      const catText = `${cat?.nameAr ?? ''} ${cat?.nameEn ?? ''} ${item.nameAr} ${item.nameEn}`;
      if (item.role === 'DRINK' || DRINK_REGEX.test(catText)) {
        drinks.push(item);
      } else if (item.role === 'SIDE' || SIDE_REGEX.test(catText)) {
        sides.push(item);
      } else {
        mains.push(item);
      }
    }

    return {
      mains, sides, drinks,
    };
  }, [items, categories]);

  if (!isOpen) return null;

  const mainItem = buckets.mains.find((i) => i.id === mainId) ?? null;
  const sideItem = buckets.sides.find((i) => i.id === sideId) ?? null;
  const drinkItem = buckets.drinks.find((i) => i.id === drinkId) ?? null;

  const picked = [mainItem, sideItem, drinkItem].filter((i): i is MenuItem => Boolean(i));
  const factor = 10 ** minorUnitDigits(currency);
  const totalMinor = picked.reduce((sum, item) => sum + Math.round(item.price * factor), 0) * sets;
  const totalPrice = totalMinor / factor;
  const budgetValue = Number(budget);
  const hasBudget = budget.trim() !== '' && Number.isFinite(budgetValue) && budgetValue > 0;
  const overBudget = hasBudget && totalMinor > Math.round(budgetValue * factor);

  const suggestMeal = () => {
    const selection = recommendMealSet(buckets, budgetValue, sets, minorUnitDigits(currency));
    setMainId(buckets.mains.find(item => selection.includes(item))?.id ?? null);
    setSideId(buckets.sides.find(item => selection.includes(item))?.id ?? null);
    setDrinkId(buckets.drinks.find(item => selection.includes(item))?.id ?? null);
    setStep(1);
    setSuggested(true);
  };

  const currentList =
    step === 1 ? buckets.mains : step === 2 ? buckets.sides : buckets.drinks;
  const currentSelectedId = step === 1 ? mainId : step === 2 ? sideId : drinkId;

  const handleSelect = (id: string) => {
    setSuggested(false);
    if (step === 1) {
      setMainId(id);
      if (buckets.sides.length > 0) setStep(2);
      else if (buckets.drinks.length > 0) setStep(3);
    } else if (step === 2) {
      setSideId((prev) => (prev === id ? null : id));
      if (buckets.drinks.length > 0) setStep(3);
    } else {
      setDrinkId((prev) => (prev === id ? null : id));
    }
  };

  const handleConfirm = () => {
    if (!mainItem || overBudget) return;
    onAddComboItems(Array.from({ length: sets }, () => picked).flat());
    setMainId(null);
    setSideId(null);
    setDrinkId(null);
    setStep(1);
    setBudget('');
    setSets(1);
    setSuggested(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="combo-builder-title"
      data-v5-combo-modal=""
    >
      <div
        className="w-full sm:max-w-xl max-h-[90dvh] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col border shadow-2xl"
        style={{
          background: 'var(--brand-menu-card, #111613)',
          color: 'var(--v5-modal-ink, var(--brand-color-text, #f8fafc))',
          borderColor: 'var(--v5-border, #334155)',
        }}
      >
        <header className="flex items-center justify-between gap-3 px-5 py-4 border-b shrink-0" style={{ borderColor: 'var(--v5-border, #334155)' }}>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--brand-color-primary, #084888)' }}>
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {isAr ? 'بناء الكومبو' : 'Combo Builder'}
            </p>
            <h2 id="combo-builder-title" className="text-lg font-black">
              {isAr ? 'كوّن وجبتك المتكاملة' : 'Build your custom meal'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-9 h-9 rounded-full flex items-center justify-center border cursor-pointer shrink-0"
            style={{ borderColor: 'var(--v5-border, #334155)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <section className="px-4 py-3 border-b shrink-0" style={{ borderColor: 'var(--v5-border, #334155)' }} data-v7-meal-planner="">
          <h3 className="text-sm font-black mb-2">{isAr ? 'مساعد اختيار الوجبة' : 'Meal planner'}</h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <label className="flex flex-col gap-1">
              {isAr ? 'الميزانية الإجمالية' : 'Total budget'} ({currencyUnit(currency, isAr)})
              <input type="number" min="0" max="100000" step="any" inputMode="decimal" value={budget}
                onChange={event => { setBudget(event.target.value); setSuggested(false); }}
                className="w-full border rounded-lg p-2 bg-transparent" />
            </label>
            <label className="flex flex-col gap-1">
              {isAr ? 'عدد الوجبات المتطابقة' : 'Identical meal sets'}
              <select value={sets} onChange={event => { setSets(Number(event.target.value)); setSuggested(false); }}
                className="w-full border rounded-lg p-2" style={{ background: 'var(--brand-menu-card, #fff)' }}>
                {Array.from({length: 8}, (_, index) => index + 1).map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </div>
          <button type="button" disabled={!hasBudget} onClick={suggestMeal}
            className="mt-2 w-full rounded-lg border p-2 text-sm font-bold disabled:opacity-40"
            style={{ borderColor: 'var(--brand-color-accent, #d9a438)' }}>
            {isAr ? 'اقترح وجبة ضمن الميزانية' : 'Suggest a meal within budget'}
          </button>
          <p className="mt-1 text-xs opacity-80" role="status">
            {overBudget ? (isAr ? 'الاختيار يتجاوز الميزانية.' : 'Selection exceeds your budget.')
              : suggested && !mainItem ? (isAr ? 'لا توجد وجبة ثابتة السعر ضمن هذه الميزانية.' : 'No fixed-price meal fits this budget.')
              : suggested ? (isAr ? 'تم اختيار الأصناف؛ راجعها قبل إضافتها.' : 'Review the suggested items before adding.')
              : (isAr ? 'الأصناف ذات الخيارات تُطلب من المنيو. السعر لا يشمل رسوم التوصيل.' : 'Customize dishes in the menu. Delivery fees are excluded.')}
          </p>
        </section>

        {/* Stepper */}
        <div className="grid grid-cols-3 gap-2 px-5 py-3 border-b text-xs font-bold shrink-0" style={{ borderColor: 'var(--v5-border, #334155)' }}>
          <button
            type="button"
            onClick={() => setStep(1)}
            className="py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer border"
            style={{
              background: step === 1 ? 'var(--brand-color-accent, #d9a438)' : 'transparent',
              color: step === 1 ? 'var(--brand-color-on-accent, #0b203d)' : 'inherit',
              borderColor: 'var(--v5-border, #334155)',
            }}
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>1. {isAr ? 'الرئيسي' : 'Main'}</span>
            {mainItem ? <Check className="w-3.5 h-3.5" /> : null}
          </button>
          <button
            type="button"
            onClick={() => setStep(2)}
            disabled={buckets.sides.length === 0}
            className="py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer border disabled:opacity-40"
            style={{
              background: step === 2 ? 'var(--brand-color-accent, #d9a438)' : 'transparent',
              color: step === 2 ? 'var(--brand-color-on-accent, #0b203d)' : 'inherit',
              borderColor: 'var(--v5-border, #334155)',
            }}
          >
            <Salad className="w-3.5 h-3.5" />
            <span>2. {isAr ? 'الجانبي' : 'Side'}</span>
            {sideItem ? <Check className="w-3.5 h-3.5" /> : null}
          </button>
          <button
            type="button"
            onClick={() => setStep(3)}
            disabled={buckets.drinks.length === 0}
            className="py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer border disabled:opacity-40"
            style={{
              background: step === 3 ? 'var(--brand-color-accent, #d9a438)' : 'transparent',
              color: step === 3 ? 'var(--brand-color-on-accent, #0b203d)' : 'inherit',
              borderColor: 'var(--v5-border, #334155)',
            }}
          >
            <CupSoda className="w-3.5 h-3.5" />
            <span>3. {isAr ? 'المشروب' : 'Drink'}</span>
            {drinkItem ? <Check className="w-3.5 h-3.5" /> : null}
          </button>
        </div>

        {/* Options Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {currentList.length === 0 ? (
              <p className="col-span-full text-center text-sm opacity-75 py-8">
                {isAr ? 'لا توجد أصناف مصنفة لهذه الخطوة حالياً.' : 'No items available for this step.'}
              </p>
            ) : (
              currentList.map((item) => {
                const selected = currentSelectedId === item.id;
                const name = isAr ? item.nameAr : item.nameEn;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className="text-start rounded-2xl border p-2.5 flex flex-col gap-2 cursor-pointer transition-all"
                    style={{
                      borderColor: selected
                        ? 'var(--brand-color-accent, #d9a438)'
                        : 'var(--v5-border, #334155)',
                      boxShadow: selected
                        ? '0 0 0 2px color-mix(in srgb, var(--brand-color-accent, #d9a438) 35%, transparent)'
                        : 'none',
                    }}
                  >
                    <div className="w-full h-24 sm:h-28 shrink-0 rounded-xl overflow-hidden bg-black/10 relative">
                      {item.image ? (
                        <img src={item.image} alt="" loading="lazy" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center opacity-35">
                          <UtensilsCrossed className="w-5 h-5" />
                        </div>
                      )}
                      {selected ? (
                        <span
                          className="absolute top-1.5 end-1.5 w-6 h-6 rounded-full flex items-center justify-center"
                          style={{
                            background: 'var(--brand-color-accent, #d9a438)',
                            color: 'var(--brand-color-on-accent, #0b203d)',
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      ) : null}
                    </div>
                    <span className="text-xs font-extrabold break-words leading-snug">{name}</span>
                    <span className="sf-price text-xs font-black tabular-nums mt-auto">
                      {formatAmount(item.price, currency)} {currencyUnit(currency, isAr)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <footer className="p-4 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--v5-border, #334155)' }}>
          <div className="text-xs">
            <div className="opacity-75">
              {isAr ? `الأصناف المختارة (${picked.length * sets})` : `Selected items (${picked.length * sets})`}
            </div>
            <div className="sf-price text-base font-black tabular-nums">
              {formatAmount(totalPrice, currency)} {currencyUnit(currency, isAr)}
            </div>
          </div>
          <button
            type="button"
            disabled={!mainItem || overBudget}
            onClick={handleConfirm}
            className="v5-btn px-5 py-3 text-sm font-black cursor-pointer disabled:opacity-40"
            style={{
              background: 'var(--brand-color-accent, #d9a438)',
              color: 'var(--brand-color-on-accent, #0b203d)',
            }}
          >
            {isAr ? 'إضافة الكومبو للسلة' : 'Add Combo to Cart'}
          </button>
        </footer>
      </div>
    </div>
  );
}
