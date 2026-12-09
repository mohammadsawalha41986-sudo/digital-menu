'use client';

import type { FormEvent } from 'react';
import type { Language } from '../types';

export function AsadCatering({ lang, whatsapp }: { lang: Language; whatsapp: string }) {
  if (!whatsapp) return null;
  const ar = lang === 'ar';

  function requestQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const message = [
      'طلب عرض سعر | Catering quote request',
      ...['occasion', 'package', 'quantity', 'location', 'duration', 'contact'].map((field) => {
        const control = event.currentTarget.elements.namedItem(field) as HTMLInputElement | HTMLSelectElement;
        const label = control.labels?.[0]?.firstChild?.textContent?.trim() || field;
        return `${label}: ${String(fields.get(field) ?? '').trim()}`;
      }),
    ].join('\n');
    window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  }

  return (
    <section id="asad-catering" className="asad-catering sf-scroll-target" aria-labelledby="asad-catering-title">
      <h2 id="asad-catering-title">{ar ? 'وجبات الشركات والعزائم' : 'Corporate catering & gatherings'}</h2>
      <form onSubmit={requestQuote}>
        <label>{ar ? 'نوع الطلب' : 'Order type'}
          <select name="occasion">
            <option>{ar ? 'وجبات شركة' : 'Corporate meals'}</option>
            <option>{ar ? 'عزيمة أو مناسبة' : 'Gathering or event'}</option>
          </select>
        </label>
        <label>{ar ? 'مستوى الباقة' : 'Package tier'}
          <select name="package">
            <option>{ar ? 'اقتصادية' : 'Economy'}</option>
            <option>{ar ? 'متوسطة' : 'Standard'}</option>
            <option>{ar ? 'مميزة' : 'Premium'}</option>
          </select>
        </label>
        <label>{ar ? 'عدد الأشخاص' : 'Number of guests'}
          <input name="quantity" type="number" min="1" max="100000" required />
        </label>
        <label>{ar ? 'موقع الشركة أو المناسبة' : 'Company or event location'}
          <input name="location" maxLength={200} required />
        </label>
        <label>{ar ? 'موعد المناسبة أو مدة التعاقد' : 'Event date or contract period'}
          <input name="duration" maxLength={100} required />
        </label>
        <label>{ar ? 'الاسم ورقم التواصل' : 'Name and contact number'}
          <input name="contact" maxLength={120} required />
        </label>
        <button type="submit">{ar ? 'طلب عرض سعر عبر واتساب' : 'Request a quote on WhatsApp'}</button>
      </form>
    </section>
  );
}
