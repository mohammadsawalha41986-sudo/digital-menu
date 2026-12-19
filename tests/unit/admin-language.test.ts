import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import proxy from '@/proxy';
import { ADMIN_LOCALE_COOKIE, parseAdminLocale, selectAdminText } from '@/i18n/admin';
import { LOCALE_COOKIE } from '@/i18n/config';

describe('independent NORIVA admin language', () => {
  it('validates preference and preserves legacy combined labels', () => {
    expect(parseAdminLocale('ar')).toBe('ar');
    expect(parseAdminLocale('en')).toBe('en');
    expect(parseAdminLocale('both')).toBe('both');
    expect(parseAdminLocale('invalid')).toBeUndefined();
    expect(selectAdminText('both', 'الولاء · Loyalty')).toBe('الولاء · Loyalty');
    expect(selectAdminText('ar', 'الولاء · Loyalty')).toBe('الولاء');
    expect(selectAdminText('en', 'الولاء · Loyalty')).toBe('Loyalty');
    expect(selectAdminText('ar', 'Dashboard')).toBe('لوحة التحكم');
    expect(selectAdminText('en', 'Active offers · العروض النشطة')).toBe('Active offers');
  });
  it('sets only the admin preference on an admin request', () => {
    const request = new NextRequest('https://example.test/admin/businesses/id/files?ui=ar&filter=pdf');
    request.cookies.set(LOCALE_COOKIE, 'en');
    const response = proxy(request);
    expect(response.cookies.get(ADMIN_LOCALE_COOKIE)?.value).toBe('ar');
    expect(response.cookies.get(ADMIN_LOCALE_COOKIE)?.path).toBe('/admin');
    expect(response.cookies.get(LOCALE_COOKIE)).toBeUndefined();
    expect(request.cookies.get(LOCALE_COOKIE)?.value).toBe('en');
  });
  it('does not let admin preference override the public menu or preview language', () => {
    for (const path of ['/m/ABC123', '/admin/preview/id']) {
      const response = proxy(new NextRequest(`https://example.test${path}?ui=ar&lang=en`));
      expect(response.cookies.get(ADMIN_LOCALE_COOKIE)).toBeUndefined();
      expect(response.cookies.get(LOCALE_COOKIE)?.value).toBe('en');
    }
  });
});
