'use client';

import React, { useState } from 'react';
import { currencyUnit, formatAmount } from '../money';
import { useSabah } from '../context';
import { Suggestions, orderableSuggestions } from './Suggestions';
import { SaleBadge, SaleUrgency, SaleWas } from './SaleTag';
import { X, Plus, Minus, Flame, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { MenuItem } from '../data/menuData';
import type { Language, CartItem } from '../types';
import { caloriesWith, chosen, countOf, defaultSelection, isSingle, missing, priceWith, selectionKey, step, toggle, type Selection } from '../choices';

/** A unique suffix for a cart line, taken when the customer adds it. */
const lineStamp = () => Date.now();

interface ItemCustomizeModalProps {
  item: MenuItem | null;
  inline?: boolean;
  lang: Language;
  onClose: () => void;
  onAddToCart: (cartItem: CartItem) => void;
  /** Adds a suggested dish as it is, without closing the sheet. */
  onQuickAdd?: (dish: MenuItem) => void;
  /** Opens a suggested dish in its own sheet. */
  onOpenDish?: (dish: MenuItem) => void;
}

export const ItemCustomizeModal: React.FC<ItemCustomizeModalProps> = ({
  item,
  inline = false,
  lang,
  onClose,
  onAddToCart,
  onQuickAdd,
  onOpenDish,
}) => {
  const { info: { currency }, items: MENU_ITEMS } = useSabah();
  const [selectedOption, setSelectedOption] = useState(
    item && item.options && item.options.length > 0 ? item.options[0] : undefined,
  );
  const [spiceLevel, setSpiceLevel] = useState<'normal' | 'spicy'>('normal');
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [selection, setSelection] = useState<Selection>(() => defaultSelection(item?.choices ?? []));
  const [shareMessage, setShareMessage] = useState<string>();
  const [showMissing, setShowMissing] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  if (!item) return null;

  const isAr = lang === 'ar';
  const canOrder = !item.isUnavailable && !item.noPrice;
  const Title = inline ? 'h1' : 'h2';
  const ingredients = isAr ? item.ingredientsAr : item.ingredientsEn;
  const galleryPhotos = Array.from(
    new Set([item.image, ...(item.gallery ?? [])].filter((u): u is string => Boolean(u))),
  );
  const displayedPhoto = galleryPhotos[activePhotoIndex] ?? item.image ?? null;
  const shareItem = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: isAr ? item.nameAr : item.nameEn, url });
      } else {
        await navigator.clipboard.writeText(url);
        setShareMessage(isAr ? 'تم نسخ رابط الصنف' : 'Product link copied');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setShareMessage(isAr ? 'يمكنك نسخ الرابط من شريط العنوان' : 'Copy the link from the address bar');
    }
  };

  // Compute base unit price
  const basePrice = selectedOption ? selectedOption.price : item.price;
  // The restaurant's own choices: each chosen option adds its difference.
  // Required choices first, then the optional ones, each in the restaurant's order.
  const groups = [...(item.choices ?? [])].sort((a, b) => Number(b.min > 0) - Number(a.min > 0));
  const picks = chosen(groups, selection);
  const unanswered = missing(groups, selection);
  const unitPrice = priceWith(basePrice, picks);
  const totalPrice = Math.round(unitPrice * quantity * 1000) / 1000;
  const energy = caloriesWith(item.calories, picks);
  // The size-like group — the first required single choice whose options
  // cost differently — lists full prices (medium 15, large 20). Every other
  // group shows what it adds, since its full price depends on the size.
  const priceSetter = groups.find(
    (group) => isSingle(group) && group.min > 0 && new Set(group.options.map((option) => option.price)).size > 1,
  )?.key;

  // Smart Meal Upgrade (Upselling §9): strictly derived from the restaurant's own
  // real size/tier modifier options — never fabricated and never auto-selected.
  const upgradeOpportunity = (() => {
    if (!priceSetter) return null;
    const sizeGroup = groups.find((g) => g.key === priceSetter);
    if (!sizeGroup) return null;
    const currentKey = selection[sizeGroup.key]?.[0];
    const currentOpt = sizeGroup.options.find((o) => o.key === currentKey);
    if (!currentOpt) return null;
    const nextTier = sizeGroup.options
      .filter((o) => o.price > currentOpt.price)
      .sort((a, b) => a.price - b.price)[0];
    if (!nextTier) return null;
    return {
      group: sizeGroup,
      option: nextTier,
      diff: Math.round((nextTier.price - currentOpt.price) * 1000) / 1000,
    };
  })();

  const handleAdd = () => {
    if (!canOrder) return;
    if (unanswered.length > 0) {
      // Point at the first choice still to make instead of adding a dish the
      // restaurant cannot prepare as ordered.
      setShowMissing(true);
      document.getElementById(`choice-${unanswered[0]?.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const cartItemId = `${item.id}-${selectedOption?.nameAr || 'std'}-${selectionKey(picks)}-${spiceLevel}-${lineStamp()}`;

    onAddToCart({
      cartItemId,
      item,
      selectedOption,
      choices: picks.length > 0 ? picks : undefined,
      spiceLevel: item.isSpicyOption ? spiceLevel : undefined,
      notes: notes.trim() || undefined,
      quantity,
      unitPrice,
      totalPrice,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      <div 
        className={inline ? "asad-detail-shell" : "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/85 backdrop-blur-md"}
        onClick={onClose}
      >
        <motion.div 
          initial={inline ? false : { opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className={inline ? "asad-detail-panel" : "relative w-full max-w-lg bg-[var(--sf-ink-111913)] border-2 border-emerald-500/40 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"}
          onClick={(e) => e.stopPropagation()}
        >
          
          {/* Header with appetizing dish image & optional multi-photo gallery */}
          <div hidden={inline && !displayedPhoto} className="sf-dish-sheet-photo relative aspect-[16/9] w-full bg-stone-950">
            {displayedPhoto ? (
              <>
                <img
                  src={displayedPhoto}
                  srcSet={activePhotoIndex === 0 ? item.imageSrcSet : undefined}
                  sizes={inline ? '(max-width: 800px) 100vw, 768px' : '512px'}
                  style={{ objectPosition: item.imagePosition }}
                  alt={isAr ? item.nameAr : item.nameEn}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                {inline ? <a className="asad-photo-zoom" href={displayedPhoto} target="_blank" rel="noreferrer">{isAr ? 'تكبير الصورة' : 'Enlarge photo'}</a> : null}
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-stone-900 text-stone-500">
                <Sparkles className="w-12 h-12 text-amber-500/30" />
              </div>
            )}
            {galleryPhotos.length > 1 ? (
              <div
                className="absolute bottom-2.5 inset-x-3 flex items-center justify-center gap-1.5 z-10"
                role="tablist"
                aria-label={isAr ? 'معرض صور الصنف' : 'Dish photo gallery'}
                data-dish-gallery=""
              >
                {galleryPhotos.map((photoUrl, idx) => (
                  <button
                    key={photoUrl}
                    type="button"
                    role="tab"
                    aria-selected={idx === activePhotoIndex}
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-10 h-10 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                      idx === activePhotoIndex
                        ? 'border-amber-400 scale-105 shadow-md'
                        : 'border-white/40 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={photoUrl} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            ) : null}
            {!inline && <motion.button
              aria-label={isAr ? "إغلاق" : "Close"}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose}
              className="absolute top-4 left-4 rtl:left-4 ltr:right-4 w-9 h-9 rounded-full bg-stone-950/80 hover:bg-stone-900 text-stone-200 hover:text-white flex items-center justify-center border border-emerald-500/40 transition-colors cursor-pointer shadow-lg"
            >
              <X className="w-5 h-5" />
            </motion.button>}

          </div>

          {/* The name sits under the photo, so the photo needs no shade. */}
          <div className="px-4 sm:px-5 pt-4">
            <div className="flex items-start justify-between gap-2">
              <Title className="text-xl sm:text-2xl font-black text-white leading-tight">
                {isAr ? item.nameAr : item.nameEn}
              </Title>
              {item.sale ? <SaleBadge item={item} isAr={isAr} /> : null}
            </div>
            {item.sale ? (
              <div className="mt-1">
                <SaleWas item={item} isAr={isAr} currency={currency} />
              </div>
            ) : null}
            {energy.kcal !== null && (
              <span className="text-xs text-amber-300 font-mono mt-0.5 block font-semibold" data-sheet-calories={energy.kcal}>
                {energy.complete ? '' : '+'}
                {energy.kcal} {isAr ? 'سعرة حرارية' : 'kcal'}
                {energy.complete
                  ? ''
                  : isAr
                    ? ' · بعض الاختيارات بلا سعرات محددة'
                    : ' · some choices have no calorie figure'}
              </span>
            )}
          </div>

          {/* Scrollable Body */}
          <div className="p-5 overflow-y-auto space-y-5 flex-1">
            {/* Description */}
            {(item.descriptionAr || item.descriptionEn) && (
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                {isAr ? item.descriptionAr : item.descriptionEn}
              </p>
            )}

            {/* Non-intrusive Smart Meal Upgrade suggestion (strictly real modifier option) */}
            {canOrder && upgradeOpportunity ? (
              <div
                className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-amber-500/40 bg-amber-500/10"
                data-smart-upgrade=""
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-extrabold text-amber-400">
                    {isAr ? 'ترقية الوجبة' : 'Upgrade your meal'}
                  </div>
                  <div className="text-xs font-bold text-white truncate">
                    {isAr ? upgradeOpportunity.option.nameAr : upgradeOpportunity.option.nameEn}{' '}
                    <span className="text-amber-300 tabular-nums">
                      (+{formatAmount(upgradeOpportunity.diff, currency)} {currencyUnit(currency, isAr)})
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSelection((prev) =>
                      toggle(prev, upgradeOpportunity.group, upgradeOpportunity.option.key),
                    )
                  }
                  className="shrink-0 px-3 py-1.5 rounded-full text-xs font-black bg-amber-400 text-stone-950 cursor-pointer"
                >
                  {isAr ? 'ترقية' : 'Upgrade'}
                </button>
              </div>
            ) : null}

            {inline ? <div className="asad-product-share">
              <button type="button" onClick={shareItem}>{isAr ? 'مشاركة الصنف' : 'Share product'}</button>
              <span role="status">{shareMessage}</span>
            </div> : null}
            {inline && ingredients ? <p>{isAr ? 'المكونات' : 'Ingredients'} · {ingredients}</p> : null}
            {inline && item.allergens?.length ? <p>{isAr ? 'مسببات الحساسية' : 'Allergens'} · {item.allergens.join(", ")}</p> : null}

            {/* Size / Option Selector (if applicable) */}
            {item.options && item.options.length > 0 && (
              <div className="space-y-2.5">
                <label className="text-xs font-black text-emerald-300 block uppercase tracking-wider">
                  {isAr ? 'اختر الحجم أو النوع' : 'Select Size or Option'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {item.options.map((opt, idx) => {
                    const isSelected = selectedOption?.nameAr === opt.nameAr;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedOption(opt)}
                        className={`p-3 rounded-2xl border text-center transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-950/80 border-emerald-400 text-white shadow-md shadow-emerald-950'
                            : 'bg-stone-900/90 border-emerald-950 text-stone-300 hover:border-emerald-700/60'
                        }`}
                      >
                        <span className="block text-xs sm:text-sm font-bold">
                          {isAr ? opt.nameAr : opt.nameEn}
                        </span>
                        <span className="block text-xs font-black text-amber-400 mt-1 tabular-nums">
                          {formatAmount(opt.price, currency)} {currencyUnit(currency, isAr)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* The restaurant's choices: size, rice, extras, swaps */}
            {groups.map((group) => {
              const picked = selection[group.key] ?? [];
              const needsAnswer = showMissing && unanswered.some((entry) => entry.key === group.key);
              const fullPrice = group.key === priceSetter;
              return (
                <fieldset key={group.key} id={`choice-${group.key}`} className="space-y-2.5" data-choice-group={group.key}>
                  <legend className="w-full flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-black text-emerald-300 uppercase tracking-wider">
                      {isAr ? group.nameAr : group.nameEn}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        needsAnswer
                          ? 'border-red-500 text-red-300 bg-red-950/60'
                          : 'border-emerald-900 text-stone-400'
                      }`}
                      data-choice-rule
                    >
                      {group.min > 0
                        ? isSingle(group)
                          ? isAr ? 'إجباري · اختر واحداً' : 'Required · pick one'
                          : group.min === group.max
                            ? isAr ? `إجباري · اختر ${group.min} (${picked.length} من ${group.max})` : `Required · pick ${group.min} (${picked.length} of ${group.max})`
                            : isAr ? `إجباري · ${group.min} إلى ${group.max} (${picked.length} من ${group.max})` : `Required · ${group.min}–${group.max} (${picked.length} of ${group.max})`
                        : isSingle(group)
                          ? isAr ? 'اختياري' : 'Optional'
                          : isAr ? `اختياري · حتى ${group.max} (${picked.length} من ${group.max})` : `Optional · up to ${group.max} (${picked.length} of ${group.max})`}
                    </span>
                  </legend>
                  {(isAr ? group.descriptionAr : group.descriptionEn) ? (
                    <p className="text-[11px] text-stone-400 -mt-1.5">{isAr ? group.descriptionAr : group.descriptionEn}</p>
                  ) : null}
                  <div className={isSingle(group) ? 'grid grid-cols-2 sm:grid-cols-3 gap-2' : 'space-y-2'}>
                    {group.options.map((option) => {
                      const on = picked.includes(option.key);
                      const count = countOf(selection, group.key, option.key);
                      // An option the customer may take more than once gets a counter.
                      if (!isSingle(group) && (option.maxQty ?? 1) > 1) {
                        const atMost = count >= (option.maxQty ?? 1) || picked.length >= group.max;
                        const name = isAr ? option.nameAr : option.nameEn;
                        return (
                          <div
                            key={option.key}
                            data-choice={option.key}
                            data-count={count}
                            className={`w-full rounded-2xl border px-3.5 py-2 flex items-center justify-between gap-3 ${
                              count > 0 ? 'bg-emerald-950/80 border-emerald-400 text-white' : 'bg-stone-900/90 border-emerald-950 text-stone-300'
                            }`}
                          >
                            <span className="flex-1 text-xs sm:text-sm font-bold">{name}</span>
                            {option.price !== 0 ? (
                              <span className="text-xs font-black text-amber-400 tabular-nums">
                                {option.price > 0 ? '+' : '−'}
                                {formatAmount(Math.abs(option.price), currency)} {currencyUnit(currency, isAr)}
                              </span>
                            ) : null}
                            <span className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={isAr ? `إنقاص ${name}` : `One fewer ${name}`}
                                disabled={count === 0}
                                onClick={() => setSelection((current) => step(current, group, option.key, -1))}
                                className="w-7 h-7 rounded-lg bg-stone-800 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-6 text-center font-black tabular-nums">{count}</span>
                              <button
                                type="button"
                                aria-label={isAr ? `زيادة ${name}` : `One more ${name}`}
                                disabled={atMost}
                                onClick={() => setSelection((current) => step(current, group, option.key, 1))}
                                className="w-7 h-7 rounded-lg bg-stone-800 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </span>
                          </div>
                        );
                      }
                      const full = !fullPrice && !isSingle(group) && !on && picked.length >= group.max;
                      const priceLabel = fullPrice
                        ? `${formatAmount(basePrice + option.price, currency)} ${currencyUnit(currency, isAr)}`
                        : option.price !== 0
                          ? `${option.price > 0 ? '+' : '−'}${formatAmount(Math.abs(option.price), currency)} ${currencyUnit(currency, isAr)}`
                          : null;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          role={isSingle(group) ? 'radio' : 'checkbox'}
                          aria-checked={on}
                          aria-disabled={full || undefined}
                          data-choice={option.key}
                          onClick={() => setSelection((current) => toggle(current, group, option.key))}
                          className={`w-full rounded-2xl border transition-all cursor-pointer ${
                            isSingle(group) ? 'p-3 text-center' : 'px-3.5 py-2.5 flex items-center justify-between gap-3 text-start'
                          } ${
                            on
                              ? 'bg-emerald-950/80 border-emerald-400 text-white shadow-md shadow-emerald-950'
                              : full
                                ? 'bg-stone-900/60 border-emerald-950 text-stone-500'
                                : 'bg-stone-900/90 border-emerald-950 text-stone-300 hover:border-emerald-700/60'
                          }`}
                        >
                          {isSingle(group) ? null : (
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 shrink-0 rounded-md border flex items-center justify-center text-[12px] font-black ${
                                on ? 'bg-emerald-500 border-emerald-400 text-stone-950' : 'border-stone-600'
                              }`}
                            >
                              {on ? '✓' : ''}
                            </span>
                          )}
                          <span className={`${isSingle(group) ? 'block' : 'flex-1'} text-xs sm:text-sm font-bold`}>
                            {isAr ? option.nameAr : option.nameEn}
                          </span>
                          {priceLabel ? (
                            <span className={`${isSingle(group) ? 'block mt-1' : ''} text-xs font-black text-amber-400 tabular-nums`}>
                              {priceLabel}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}

            {/* Spice Level (if applicable) */}
            {item.isSpicyOption && (
              <div className="space-y-2.5">
                <label className="text-xs font-black text-emerald-300 block uppercase tracking-wider">
                  {isAr ? 'درجة الحرارة والنكهة' : 'Spice Level'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSpiceLevel('normal')}
                    className={`py-2.5 px-3 rounded-2xl border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      spiceLevel === 'normal'
                        ? 'bg-stone-850 border-emerald-400 text-white shadow-sm'
                        : 'bg-stone-900 border-emerald-950 text-stone-400 hover:border-emerald-800'
                    }`}
                  >
                    {isAr ? 'عادي (غير حار)' : 'Normal (Mild)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpiceLevel('spicy')}
                    className={`py-2.5 px-3 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      spiceLevel === 'spicy'
                        ? 'bg-red-950/90 border-red-500 text-red-200 shadow-sm'
                        : 'bg-stone-900 border-emerald-950 text-stone-400 hover:border-emerald-800'
                    }`}
                  >
                    <Flame className="w-4 h-4 text-red-400" />
                    <span>{isAr ? 'حار (سبايسي)' : 'Spicy'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Complete your meal — the restaurant's own suggestions */}
            {onQuickAdd ? (
              <Suggestions
                title={isAr ? 'غالبًا ما يتم طلبه مع' : 'Often ordered together'}
                dishes={orderableSuggestions(item.pairsWith ?? [], MENU_ITEMS, [item.id])}
                isAr={isAr}
                onAdd={onQuickAdd}
                onOpen={onOpenDish}
              />
            ) : null}

            {/* Special Instructions */}
            <div className="space-y-1.5 pt-2">
              <label className="text-xs font-bold text-stone-300 block">
                {isAr ? 'ملاحظات خاصة للطلب (اختياري)' : 'Special Requests (Optional)'}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isAr ? 'مثال: بدون مخلل، خبز محمر مقرمش، ثومية زيادة...' : 'e.g., No pickles, extra toasted, extra crispy...'}
                className="w-full bg-stone-950 border border-emerald-950 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder-stone-400 focus:outline-none focus:border-emerald-400"
              />
            </div>

          </div>

          {/* Footer with Quantity & Add Button */}
          {canOrder ? <div className="p-4 bg-stone-950 border-t border-emerald-950 flex items-center justify-between gap-4">
            
            {/* Quantity Stepper */}
            <div className="flex items-center bg-stone-900 border border-emerald-950 rounded-xl p-1 shrink-0">
              <button
                type="button"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-8 h-8 rounded-lg bg-stone-800 hover:bg-stone-750 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center font-black text-white text-sm tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity(quantity + 1)}
                className="w-8 h-8 rounded-lg bg-stone-800 hover:bg-stone-750 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Add to Cart CTA with Motion */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleAdd}
              className="flex-1 flex items-center justify-between px-5 py-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-stone-950 font-black text-sm shadow-xl shadow-amber-500/25 border border-amber-300 transition-all cursor-pointer"
            >
              <span>
                {unanswered.length > 0 && showMissing
                  ? isAr
                    ? `اختر ${unanswered[0]?.nameAr}`
                    : `Choose ${unanswered[0]?.nameEn}`
                  : isAr
                    ? 'إضافة إلى الطلب'
                    : 'Add to Order'}
              </span>
              <span className="tabular-nums">
                {formatAmount(totalPrice, currency)} {currencyUnit(currency, isAr)}
              </span>
            </motion.button>

          </div> : <p className="p-4" role="status">{item.isUnavailable
            ? isAr ? 'غير متوفر حاليًا' : 'Currently unavailable'
            : isAr ? 'السعر غير متوفر' : 'Price unavailable'}</p>}

        </motion.div>
      </div>
    </AnimatePresence>
  );
};
