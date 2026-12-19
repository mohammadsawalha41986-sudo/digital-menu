'use client';
import { createContext, useContext, type ReactNode } from 'react';
import { ADMIN_LOCALE_QUERY, selectAdminText, type AdminLocale } from '@/i18n/admin';

const Locale = createContext<AdminLocale>('both');
export function AdminLocaleProvider({ locale, children }: { locale: AdminLocale; children: ReactNode }) {
  return <Locale.Provider value={locale}>{children}</Locale.Provider>;
}
export function useAdminLocale() {
  const locale = useContext(Locale);
  return { locale, t: (value: string) => selectAdminText(locale, value) };
}
export function AdminText({ ar, en, both }: { ar: string; en: string; both?: string }) {
  const { locale } = useAdminLocale();
  return locale === 'ar' ? ar : locale === 'en' ? en : both ?? en;
}
export function AdminLabel({ value }: { value: string }) {
  return useAdminLocale().t(value);
}
export function AdminLanguageSwitcher() {
  const { locale } = useAdminLocale();
  return <div className="noriva-language" role="group" aria-label="لغة لوحة التحكم / Admin language">
    {([['ar','العربية'], ['en','English'], ['both','AR + EN']] as const).map(([value, label]) =>
      <button type="button" key={value} lang={value === 'ar' ? 'ar' : 'en'} aria-pressed={locale === value} onClick={() => {
        const url = new URL(window.location.href);
        url.searchParams.set(ADMIN_LOCALE_QUERY, value);
        window.location.assign(url.href);
      }}>{label}</button>)}
  </div>;
}
