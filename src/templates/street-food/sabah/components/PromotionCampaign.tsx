'use client';

import { useEffect, useId, useRef } from 'react';
import { X, ArrowLeft, ArrowRight } from 'lucide-react';
import type { Language } from '../types';
import type { MenuOffer } from '../context';
import type { MenuItem } from '../data/menuData';
import { formatAmount, currencyUnit } from '../money';
import './promotion-campaign.css';

type DisplayOffer = MenuOffer & { dish?: MenuItem };

function safeOfferUrl(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

function OfferContent({ offer, lang, currency }: { offer: DisplayOffer; lang: Language; currency: string }) {
  const ar = lang === 'ar';
  return <>
    {offer.image && <img src={offer.image} srcSet={offer.imageSrcSet} sizes="(max-width: 600px) 95vw, 520px" alt="" className="noriva-promo__image" />}
    <div className="noriva-promo__copy">
      <h3>{ar ? offer.titleAr : offer.titleEn}</h3>
      {(ar ? offer.descriptionAr : offer.descriptionEn) && <p>{ar ? offer.descriptionAr : offer.descriptionEn}</p>}
      {offer.price !== undefined && <div className="noriva-promo__price">
        <strong>{formatAmount(offer.price, currency)} {currencyUnit(currency, ar)}</strong>
        {offer.originalPrice !== undefined && offer.originalPrice > offer.price && <s>{formatAmount(offer.originalPrice, currency)}</s>}
      </div>}
    </div>
  </>;
}

const seenPromotions = new Set<string>();

export function PromotionPopup({ offer, lang, currency, scope, preview, onSeeOffer }: {
  offer: DisplayOffer; lang: Language; currency: string; scope: string;
  preview?: boolean; onSeeOffer: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const label = useId();
  const ar = lang === 'ar';
  // The launch belongs to the restaurant, not a particular offer, language or branch.
  // Defer until mount is confirmed so a discarded Strict Mode effect never consumes it.
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || !el.isConnected || el.open || (offer.endsAt && Date.parse(offer.endsAt) <= Date.now())) return;
      const key = 'noriva-promo:v2:' + scope;
      if (!preview) {
        if (seenPromotions.has(key)) return;
        try {
          if (sessionStorage.getItem(key)) return;
        } catch { /* The in-memory guard still covers client navigation. */ }
      }
      el.showModal();
      if (!preview) {
        seenPromotions.add(key);
        try { sessionStorage.setItem(key, '1'); } catch { /* Storage may be blocked. */ }
      }
    });
    return () => {
      cancelled = true;
      if (el.open) el.close();
    };
  }, [scope, preview, offer.endsAt]);
  const cta = safeOfferUrl(offer.ctaUrl);
  return <dialog ref={dialog} className="noriva-promo-dialog" aria-labelledby={label} dir={ar ? 'rtl' : 'ltr'} data-noriva-offer-popup>
    <div className="noriva-promo__header">
      <h2 id={label}>{ar ? 'عروض اليوم' : 'Today’s offers'}</h2>
      <button autoFocus type="button" aria-label={ar ? 'إغلاق العرض' : 'Close offer'} onClick={() => dialog.current?.close()}><X size={22} /></button>
    </div>
    <OfferContent offer={offer} lang={lang} currency={currency} />
    <div className="noriva-promo__actions">
      <button type="button" className="noriva-promo__primary" onClick={() => {
        dialog.current?.close();
        if (cta && !preview) window.location.assign(cta);
        else onSeeOffer();
      }}>{ar ? 'شاهد العرض' : 'See offer'} {ar ? <ArrowLeft size={17} /> : <ArrowRight size={17} />}</button>
      <button type="button" className="noriva-promo__secondary" onClick={() => dialog.current?.close()}>{ar ? 'تصفح المنيو' : 'Browse menu'}</button>
    </div>
  </dialog>;
}

export function PromotionBanner({ offer, lang, currency, preview, onSeeOffer }: {
  offer: MenuOffer; lang: Language; currency: string; preview?: boolean; onSeeOffer: () => void;
}) {
  const ar = lang === 'ar';
  const cta = safeOfferUrl(offer.ctaUrl);
  return <article className="noriva-promo-banner" data-noriva-promotion-banner={offer.key} dir={ar ? 'rtl' : 'ltr'}>
    <OfferContent offer={offer} lang={lang} currency={currency} />
    <div className="noriva-promo__actions">
      <button className="noriva-promo__primary" type="button" onClick={() => {
        if (cta && !preview) window.location.assign(cta); else onSeeOffer();
      }}>{ar ? (offer.ctaLabelAr || 'شاهد العرض') : (offer.ctaLabelEn || 'See offer')}</button>
    </div>
  </article>;
}
