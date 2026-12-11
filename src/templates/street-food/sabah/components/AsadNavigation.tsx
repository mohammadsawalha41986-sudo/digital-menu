'use client';

import Link from 'next/link';
import { useId, useState } from 'react';

import { House, LayoutGrid, ShoppingBag, Tag } from 'lucide-react';
import type { MenuCategory } from '../data/menuData';
import type { Language } from '../types';

export function CategoryDirectory({ categories, lang, onSelect, hrefFor, expanded }: {
  categories: MenuCategory[];
  expanded: boolean;
  lang: Language;
  onSelect: (id: string) => void;
  hrefFor: (id: string) => string | undefined;
}) {
  const directoryId = useId();
  if (categories.length === 0) return null;
  const ar = lang === 'ar';

  const title = ar ? 'تصفّح الأقسام' : 'Browse categories';
  const cards = <ul className="asad-tiles">
        {categories.map((category) => {
          const href = hrefFor(category.id);
          const content = <>
            <CategoryPhoto key={JSON.stringify([category.image, category.fallbackImage])} category={category} />
            <span>{ar ? category.nameAr : category.nameEn}</span>
          </>;
          return (
            <li key={category.id}>
              {href
                ? <Link href={href} prefetch={false}>{content}</Link>
                : <a href={`#${encodeURIComponent(category.id)}`} onClick={() => onSelect(category.id)}>{content}</a>}
            </li>
          );
        })}
      </ul>;

  return expanded ? (
    <section className="asad-directory" aria-labelledby="asad-directory-title">
      <h2 id="asad-directory-title">{title}</h2>
      {cards}
    </section>
  ) : (
    <>
      <button type="button" popoverTarget={directoryId} className="menu-directory-trigger">
        <LayoutGrid aria-hidden="true" size={16} /> {title}
      </button>
      <section popover="auto" id={directoryId} className="menu-category-directory" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button type="button" popoverTarget={directoryId} popoverTargetAction="hide">{ar ? 'إغلاق' : 'Close'}</button>
        </header>
        {cards}
      </section>
    </>
  );
}

function CategoryPhoto({ category }: { category: MenuCategory }) {
  const [failed, setFailed] = useState<string[]>([]);
  const cover = category.image && !failed.includes(category.image);
  const src = cover ? category.image : category.fallbackImage;
  if (!src || failed.includes(src)) return null;

  return (
    <span className="asad-tile-photo">
      {/* The media pipeline supplies responsive WebP URLs. */}
      <img key={src} src={src} srcSet={cover ? category.imageSrcSet : category.fallbackImageSrcSet}
        sizes="(min-width: 1050px) 25vw, (min-width: 700px) 33vw, 50vw"
        style={{ objectPosition: cover ? category.imagePosition : category.fallbackImagePosition }}
        loading="lazy" decoding="async" alt="" onError={() => setFailed((previous) => [...previous, src])} />
    </span>
  );
}

export function AsadMobileNav({ lang, offersHref, cartCount, onOpenCart, homeHref }: {
  lang: Language;
  offersHref?: string;
  homeHref?: string;
  cartCount: number;
  onOpenCart: () => void;
}) {
  const ar = lang === 'ar';
  return (
    <nav className="asad-dock" data-dock="mobile" aria-label={ar ? 'التنقل الرئيسي' : 'Main navigation'}>
      <Link href={homeHref ?? '#asad-home'}><House aria-hidden="true" />{ar ? 'الرئيسية' : 'Home'}</Link>
      <Link href={`${homeHref ?? ''}#menu-section`}><LayoutGrid aria-hidden="true" />{ar ? 'المنيو' : 'Menu'}</Link>
      {offersHref ? <a href={offersHref}><Tag aria-hidden="true" />{ar ? 'العروض' : 'Offers'}</a> : null}
      <button type="button" onClick={onOpenCart}>
        <span className="asad-dock-cart"><ShoppingBag aria-hidden="true" />{cartCount > 0 ? <b>{cartCount}</b> : null}</span>
        {ar ? 'السلة' : 'Cart'}
      </button>
    </nav>
  );
}
