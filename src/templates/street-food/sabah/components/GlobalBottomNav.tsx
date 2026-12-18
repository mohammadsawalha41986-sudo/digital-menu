'use client';

import React from 'react';
import { House, LayoutGrid, MoreHorizontal, ShoppingBag, Tag } from 'lucide-react';
import type { Language } from '../types';

/**
 * Universal NORIVA V5 Fixed Bottom Navigation Dock (§6).
 *
 * Works across ALL restaurants and themes, adapting its slots dynamically so
 * inactive features (e.g. Offers when a restaurant has none) are never shown.
 */
export function GlobalBottomNav({
  lang,
  activeTab,
  hasOffers,
  cartCount,
  onGoHome,
  onGoMenu,
  onGoOffers,
  onOpenCart,
  onOpenMore,
}: {
  lang: Language;
  activeTab: 'home' | 'menu' | 'offers';
  hasOffers: boolean;
  cartCount: number;
  onGoHome: () => void;
  onGoMenu: () => void;
  onGoOffers: () => void;
  onOpenCart: () => void;
  onOpenMore: () => void;
}) {
  const isAr = lang === 'ar';

  return (
    <nav
      className="v5-bottom-dock"
      data-dock="mobile"
      data-v5-bottom-nav=""
      aria-label={isAr ? 'التنقل السريع' : 'Quick navigation'}
    >
      <button
        type="button"
        className="v5-bottom-dock__item"
        data-active={activeTab === 'home' ? 'true' : 'false'}
        onClick={onGoHome}
      >
        <House className="w-5 h-5" aria-hidden="true" />
        <span>{isAr ? 'الرئيسية' : 'Home'}</span>
      </button>

      <button
        type="button"
        className="v5-bottom-dock__item"
        data-active={activeTab === 'menu' ? 'true' : 'false'}
        onClick={onGoMenu}
      >
        <LayoutGrid className="w-5 h-5" aria-hidden="true" />
        <span>{isAr ? 'المنيو' : 'Menu'}</span>
      </button>

      {hasOffers ? (
        <button
          type="button"
          className="v5-bottom-dock__item"
          data-active={activeTab === 'offers' ? 'true' : 'false'}
          onClick={onGoOffers}
        >
          <Tag className="w-5 h-5" aria-hidden="true" />
          <span>{isAr ? 'العروض' : 'Offers'}</span>
        </button>
      ) : null}

      <button
        type="button"
        className="v5-bottom-dock__item"
        onClick={onOpenCart}
      >
        <ShoppingBag className="w-5 h-5" aria-hidden="true" />
        {cartCount > 0 ? <span className="v5-bottom-dock__cart-badge">{cartCount}</span> : null}
        <span>{isAr ? 'السلة' : 'Cart'}</span>
      </button>

      <button
        type="button"
        className="v5-bottom-dock__item"
        onClick={onOpenMore}
      >
        <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
        <span>{isAr ? 'المزيد' : 'More'}</span>
      </button>
    </nav>
  );
}
