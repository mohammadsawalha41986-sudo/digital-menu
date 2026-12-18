'use client';

import Link from 'next/link';
import React, { useEffect, useRef } from 'react';
import {
  Flame,
  LayoutGrid,
  Sparkles,
  UtensilsCrossed,
  Coffee,
  Salad,
  Pizza,
  Sandwich,
  Beef,
} from 'lucide-react';
import type { CategoryRailStyle } from '@/design/noriva-v5-themes';
import type { MenuCategory } from '../data/menuData';
import type { Language } from '../types';

function FallbackIcon({ id }: { id: string }) {
  const cls = 'w-5 h-5';
  const k = id.toLowerCase();
  if (k.includes('combo') || k.includes('offer')) return <Sparkles className={cls} />;
  if (k.includes('coffee') || k.includes('drink') || k.includes('juice') || k.includes('bev'))
    return <Coffee className={cls} />;
  if (k.includes('salad') || k.includes('app')) return <Salad className={cls} />;
  if (k.includes('pizza')) return <Pizza className={cls} />;
  if (k.includes('sand') || k.includes('shawarma') || k.includes('burger')) return <Sandwich className={cls} />;
  if (k.includes('grill') || k.includes('meat') || k.includes('lamb')) return <Beef className={cls} />;
  if (k.includes('popular') || k.includes('new')) return <Flame className={cls} />;
  return <UtensilsCrossed className={cls} />;
}

export function VisualCategoryRail({
  categories,
  selectedCategory,
  lang,
  style,
  hrefForCategory,
  onSelectCategory,
}: {
  categories: MenuCategory[];
  selectedCategory: string;
  lang: Language;
  style: CategoryRailStyle;
  hrefForCategory?: (id: string) => string | undefined;
  onSelectCategory: (id: string) => void;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const isAr = lang === 'ar';

  useEffect(() => {
    const rail = railRef.current;
    const active = rail?.querySelector<HTMLElement>('[data-active="true"]');
    if (!rail || !active) return;
    const r = rail.getBoundingClientRect();
    const a = active.getBoundingClientRect();
    if (a.left < r.left) rail.scrollBy({ left: a.left - r.left - 16, behavior: 'smooth' });
    else if (a.right > r.right) rail.scrollBy({ left: a.right - r.right + 16, behavior: 'smooth' });
  }, [selectedCategory]);

  if (categories.length === 0) return null;

  if (style === 'tiles') {
    return (
      <section aria-label={isAr ? 'الأقسام الرئيسية' : 'Categories'} data-v5-category-rail="tiles">
        <div className="v5-cat-tiles-grid">
          {categories.slice(0, 8).map((cat) => {
            const active = selectedCategory === cat.id;
            const name = isAr ? cat.nameAr : cat.nameEn;
            const photo = cat.image || cat.fallbackImage;
            const href = hrefForCategory?.(cat.id);
            const inner = (
              <>
                {photo ? (
                  <img src={photo} alt="" loading="lazy" decoding="async" className="v5-cat-tile__bg" />
                ) : null}
                <span className="v5-cat-tile__scrim" aria-hidden="true" />
                <span className="v5-cat-tile__text">{name}</span>
              </>
            );
            return href ? (
              <Link
                key={cat.id}
                href={href}
                prefetch={false}
                className="v5-cat-tile"
                data-active={active ? 'true' : 'false'}
              >
                {inner}
              </Link>
            ) : (
              <button
                key={cat.id}
                type="button"
                className="v5-cat-tile"
                data-active={active ? 'true' : 'false'}
                onClick={() => onSelectCategory(cat.id)}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <div className="v5-cat-rail-wrap" data-v5-category-rail={style}>
      <div ref={railRef} className="v5-cat-rail hide-scrollbar" role="navigation" aria-label={isAr ? 'أقسام المنيو' : 'Menu categories'}>
        <button
          type="button"
          className="v5-cat-circle"
          data-active={selectedCategory === 'all' ? 'true' : 'false'}
          aria-pressed={selectedCategory === 'all'}
          onClick={() => onSelectCategory('all')}
        >
          <span className="v5-cat-circle__ring">
            <LayoutGrid className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="v5-cat-circle__label">{isAr ? 'الكل' : 'All'}</span>
        </button>

        {categories.map((cat) => {
          const active = selectedCategory === cat.id;
          const name = isAr ? cat.nameAr : cat.nameEn;
          const photo = cat.image || cat.fallbackImage;
          const href = hrefForCategory?.(cat.id);
          const content = (
            <>
              <span className="v5-cat-circle__ring">
                {photo ? (
                  <img
                    src={photo}
                    srcSet={cat.image ? cat.imageSrcSet : cat.fallbackImageSrcSet}
                    sizes="64px"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="v5-cat-circle__img"
                  />
                ) : (
                  <FallbackIcon id={cat.id} />
                )}
              </span>
              <span className="v5-cat-circle__label">{name}</span>
            </>
          );

          return href ? (
            <Link
              key={cat.id}
              href={href}
              prefetch={false}
              className="v5-cat-circle"
              data-active={active ? 'true' : 'false'}
              aria-current={active ? 'page' : undefined}
            >
              {content}
            </Link>
          ) : (
            <button
              key={cat.id}
              type="button"
              className="v5-cat-circle"
              data-active={active ? 'true' : 'false'}
              aria-pressed={active}
              onClick={() => onSelectCategory(cat.id)}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}
