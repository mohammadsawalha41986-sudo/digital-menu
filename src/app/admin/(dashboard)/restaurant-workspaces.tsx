'use client';

import { useAdminLocale } from '../locale';
import { useState } from 'react';
import Link from 'next/link';
import { Eye, Search, Utensils, Image as ImageIcon, Palette } from 'lucide-react';

export interface RestaurantWorkspaceCard {
  id: string; nameAr: string; nameEn: string | null; status: string;
  color: string; cover: string | null; logo: string | null;
  menus: number; items: number; branches: number;
}

export function RestaurantWorkspaces({ cards }: { cards: RestaurantWorkspaceCard[] }) {
  const { locale } = useAdminLocale();
  const l = (ar: string, en: string) => locale === 'en' ? en : ar;
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const visible = cards.filter(card =>
    (status === 'all' || status === card.status) &&
    [card.nameAr, card.nameEn ?? ''].some(name => name.toLowerCase().includes(query.trim().toLowerCase())));
  return <section className="admin__panel noriva-workspace-panel" dir={locale === 'en' ? 'ltr' : 'rtl'} aria-labelledby="workspaces-heading">
    <header className="admin__panel-head">
      <h2 id="workspaces-heading" className="admin__panel-title">{l('المطاعم والفروع', 'Restaurants and branches')}</h2>
      <Link className="admin__button admin__button--secondary" href="/admin/businesses">{l('إدارة جميع المطاعم', 'Manage all restaurants')}</Link>
    </header>
    <div className="noriva-workspace-filters">
      <label className="noriva-workspace-search"><Search aria-hidden="true" size={18} /><input className="admin__input" aria-label={l('البحث عن مطعم', 'Search restaurants')} placeholder={l('ابحث باسم المطعم أو الفرع', 'Search restaurant or branch')} value={query} onChange={e=>setQuery(e.target.value)} /></label>
      <select className="admin__select" aria-label={l('حالة المطعم', 'Restaurant status')} value={status} onChange={e=>setStatus(e.target.value)}>
        <option value="all">{l('جميع الحالات', 'All statuses')}</option>
        {Array.from(new Set(cards.map(c=>c.status))).map(s => <option key={s} value={s}>{s === 'ACTIVE' ? l('نشط','Active') : s === 'DRAFT' ? l('مسودة','Draft') : s}</option>)}
      </select>
    </div>
    <div className="noriva-workspace-grid">
      {visible.map(card => <article className="noriva-workspace-card" key={card.id} style={{'--workspace-color': card.color} as React.CSSProperties}>
        <div className="noriva-workspace-card__cover">
          {/* Real tenant-selected asset only; no stock or fabricated food. */}
          {card.cover ? <img alt="" src={card.cover} loading="lazy" /> : <div className="noriva-workspace-card__fallback"><ImageIcon size={34} aria-hidden="true" /></div>}
          {card.logo && <img className="noriva-workspace-card__logo" alt="" src={card.logo} />}
        </div>
        <div className="noriva-workspace-card__body">
          <Link href={'/admin/businesses/' + card.id} className="noriva-workspace-card__name">{locale === 'en' ? card.nameEn || card.nameAr : card.nameAr || card.nameEn}</Link>
          <span className={'noriva-workspace-status ' + (card.status === 'ACTIVE' ? 'is-live' : '')}>{card.status === 'ACTIVE' ? l('نشط','Active') : card.status === 'DRAFT' ? l('مسودة','Draft') : card.status}</span>
          <p className="admin__hint">{l(`${card.menus} منيو · ${card.items} صنف · ${card.branches} فرع`, `${card.menus} menus · ${card.items} dishes · ${card.branches} branches`)}</p>
          <div className="noriva-workspace-card__actions">
            <Link className="admin__button" href={'/admin/businesses/' + card.id + '/menus'}><Utensils size={16} /> {l('إدارة المنيو', 'Manage menu')}</Link>
            <Link className="admin__button admin__button--secondary" href={'/admin/preview/' + card.id + '?draft=1'}><Eye size={16} /> {l('معاينة', 'Preview')}</Link>
            <Link className="admin__button admin__button--secondary" href={'/admin/businesses/' + card.id + '/design'}><Palette size={16} /> {l('التصميم', 'Design')}</Link>
          </div>
        </div>
      </article>)}
    </div>
    {visible.length === 0 && <p className="admin__empty" role="status">{l('لا توجد مطاعم مطابقة.', 'No matching restaurants.')}</p>}
  </section>;
}
