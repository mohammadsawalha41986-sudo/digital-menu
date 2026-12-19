'use client';
import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import { LayoutGrid, UtensilsCrossed } from 'lucide-react';
import type { MenuCategory } from '../data/menuData';
import type { Language } from '../types';
import type { CategoryNavigation, CategoryNavMode } from '../category-navigation';
import type { CategoryRailStyle } from '@/design/noriva-v5-themes';

export function CustomCategoryNavigation({ config, fallbackStyle, categories, selected, lang, count, hrefFor, onSelect }: {
  config: CategoryNavigation; fallbackStyle: CategoryRailStyle; categories: MenuCategory[];
  selected: string; lang: Language; count: (id: string) => number;
  hrefFor?: (id: string) => string | undefined; onSelect: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const ar = lang === 'ar';
  const title = ar ? 'تصفح الأقسام' : 'Browse categories';
  useEffect(() => {
    const rail = ref.current;
    const current = rail?.querySelector<HTMLElement>('[data-active="true"]');
    if (!rail || !current || rail.scrollWidth <= rail.clientWidth) return;
    const a = current.getBoundingClientRect(), r = rail.getBoundingClientRect();
    if (a.left < r.left) rail.scrollBy({left:a.left-r.left-12});
    else if (a.right > r.right) rail.scrollBy({left:a.right-r.right+12});
  }, [selected]);
  const resolved = (mode: CategoryNavMode) => mode !== 'legacy' ? mode : fallbackStyle === 'tiles' ? 'grid' : fallbackStyle === 'pills' ? 'tabs' : 'circles';
  const styles = {
    '--cn-size': config.size+'px', '--cn-gap': config.gap+'px', '--cn-radius': config.radius+'px',
    '--cn-font': config.fontSize+'px', '--cn-border-width': config.borderWidth+'px',
    '--cn-mobile-cols': config.columnsMobile, '--cn-tablet-cols': config.columnsTablet, '--cn-desktop-cols': config.columnsDesktop,
    '--cn-bg': config.background ?? 'var(--brand-menu-page, #FAF8F4)',
    '--cn-text': config.text ?? 'var(--brand-color-text, #10233F)',
    '--cn-border': config.border ?? 'var(--brand-color-border, #E5DFD5)',
    '--cn-active': config.active ?? 'var(--brand-color-primary, #124A91)',
  } as CSSProperties;
  if (!categories.length) return null;
  const nodes: MenuCategory[] = [...(config.all ? [{id:'all',nameAr:'الكل',nameEn:'All',icon:'grid'}] : []), ...categories];
  return <section className="noriva-category-designer" aria-label={title} style={styles}
    data-mobile={resolved(config.mobile)} data-tablet={resolved(config.tablet)} data-desktop={resolved(config.desktop)}
    data-sticky={config.sticky} data-shadow={config.shadow} data-images={config.images} data-names={config.names}
    {...(config.sticky ? {'data-sticky-bar':true} : {})}>
    {config.title && <h2>{title}</h2>}
    <div ref={ref} className="noriva-category-designer__rail" role="navigation" aria-label={title}>
      {nodes.map(cat=>{
        const name=ar?cat.nameAr:cat.nameEn;
        const photo = cat.image || cat.fallbackImage;
        const href=cat.id==='all'?undefined:hrefFor?.(cat.id);
        const active=cat.id===selected;
        const inner=<>
          <span className="noriva-category-designer__photo">
            {photo && config.images ? <img src={photo} srcSet={cat.image ? cat.imageSrcSet : cat.fallbackImageSrcSet} sizes={config.size+"px"} style={{objectPosition:cat.image?cat.imagePosition:cat.fallbackImagePosition}} alt="" loading="lazy" decoding="async"/> : cat.id==='all'?<LayoutGrid aria-hidden="true"/>:<UtensilsCrossed aria-hidden="true"/>}
          </span>
          <span className="noriva-category-designer__icon">{cat.id==='all'?<LayoutGrid aria-hidden="true"/>:<UtensilsCrossed aria-hidden="true"/>}</span>
          <span className="noriva-category-designer__name">{name}</span>
          {config.counts && cat.id!=='all' && <span className="noriva-category-designer__count">{count(cat.id)}</span>}
        </>;
        const props={className:'noriva-category-designer__item','data-active':active,'aria-label':name};
        return href?<Link key={cat.id} href={href} prefetch={false} aria-current={active?'page':undefined} {...props}>{inner}</Link>:
          <button key={cat.id} type="button" aria-pressed={active} onClick={()=>onSelect(cat.id)} {...props}>{inner}</button>;
      })}
    </div>
  </section>;
}
