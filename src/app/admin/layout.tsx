import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { ADMIN_LOCALE_COOKIE, parseAdminLocale } from '@/i18n/admin';
import { AdminLocaleProvider } from './locale';

export const metadata: Metadata = {
  title: 'Digital Profile OS — Admin',
  robots: { index: false, follow: false },
};

/** Admin language is independent of the visitor's public-menu preference. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const locale = parseAdminLocale((await cookies()).get(ADMIN_LOCALE_COOKIE)?.value) ?? 'both';
  return (
    <AdminLocaleProvider locale={locale}>
      <div className="admin" dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale === 'ar' ? 'ar' : 'en'} data-admin-locale={locale}>
        {children}
      </div>
    </AdminLocaleProvider>
  );
}
