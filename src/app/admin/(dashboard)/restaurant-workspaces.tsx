'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Eye, Search, Utensils, Image as ImageIcon, Palette } from 'lucide-react';

export interface RestaurantWorkspaceCard {
  id: string; nameAr: string; nameEn: string | null; status: string;
  color: string; cover: string | null; logo: string | null;
  menus: number; items: number; branches: number;
}

export function RestaurantWorkspaces({ cards }: { cards: RestaurantWorkspaceCard[] }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const visible = cards.filter(card =>
    (status === 'all' || status === card.status) &&
    [card.nameAr, card.nameEn ?? ''].some(name => name.toLowerCase().includes(query.trim().toLowerCase())));
  return <section className="admin__panel noriva-workspace-panel" dir="rtl" aria-labelledby="workspaces-heading">
    <header className="admin__panel-head">
      <h2 id="workspaces-heading" className="admin__panel-title">المطاعم والفروع</h2>
      <Link className="admin__button admin__button--secondary" href="/admin/businesses">إدارة جميع المطاعم</Link>
    </header>
    <div className="noriva-workspace-filters">
      <label className="noriva-workspace-search"><Search aria-hidden="true" size={18} /><input className="admin__input" aria-label="البحث عن مطعم" placeholder="ابحث باسم المطعم أو الفرع" value={query} onChange={e=>setQuery(e.target.value)} /></label>
      <select className="admin__select" aria-label="حالة المطعم" value={status} onChange={e=>setStatus(e.target.value)}>
        <option value="all">جميع الحالات</option>
        {Array.from(new Set(cards.map(c=>c.status))).map(s => <option key={s} value={s}>{s === 'ACTIVE' ? 'نشط' : s === 'DRAFT' ? 'مسودة' : s}</option>)}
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
          <Link href={'/admin/businesses/' + card.id} className="noriva-workspace-card__name">{card.nameAr || card.nameEn}</Link>
          <span className={'noriva-workspace-status ' + (card.status === 'ACTIVE' ? 'is-live' : '')}>{card.status === 'ACTIVE' ? 'نشط' : card.status === 'DRAFT' ? 'مسودة' : card.status}</span>
          <p className="admin__hint">{card.menus} منيو · {card.items} صنف · {card.branches} فرع</p>
          <div className="noriva-workspace-card__actions">
            <Link className="admin__button" href={'/admin/businesses/' + card.id + '/menus'}><Utensils size={16} /> إدارة المنيو</Link>
            <Link className="admin__button admin__button--secondary" href={'/admin/preview/' + card.id + '?draft=1'}><Eye size={16} /> معاينة</Link>
            <Link className="admin__button admin__button--secondary" href={'/admin/businesses/' + card.id + '/design'}><Palette size={16} /> التصميم</Link>
          </div>
        </div>
      </article>)}
    </div>
    {visible.length === 0 && <p className="admin__empty" role="status">لا توجد مطاعم مطابقة.</p>}
  </section>;
}
