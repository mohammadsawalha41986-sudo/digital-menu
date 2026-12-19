import { expect, test } from '@playwright/test';
import { signIn } from './support/admin';

/** Real admin routes, never the static preview. Read-only checks on seeded data. */
test('all restaurant service groups and builder pages render in Arabic and English', async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/admin/businesses');
  const href = await page.getByRole('link', { name: 'Demo Restaurant', exact: true }).getAttribute('href');
  expect(href).toBeTruthy();
  const id = href!.split('/').at(-1)!;
  const base = '/admin/businesses/' + id;
  const build = '/admin/build/' + id;
  const global = ['/admin','/admin/businesses','/admin/businesses/new','/admin/create','/admin/locations','/admin/delivery-platforms','/admin/marketing','/admin/search','/admin/staff','/admin/api-keys','/admin/account'];
  const restaurant = ['', 'manage','sections','menus','options','upsell','nutrition','studio','design','brand','template','banners','media','files','offers','discounts','marketing','analytics','qr','share','review','branches','hours','delivery','channels','channel-pricing','quick','orders','customers','loyalty','history','health','data','compare'].map(segment => segment ? base + '/' + segment : base);
  const builder = ['brand','style','details','menu','images','builder','qr','connect','review'].map(step => build + '/' + step);
  for (const lang of ['ar', 'en'] as const) {
    for (const route of [...global, ...restaurant, ...builder]) {
      const response = await page.goto(route + '?ui=' + lang, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), route + ' ' + lang).toBeLessThan(400);
      await expect(page.locator('.admin[data-admin-locale]'), route).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      await expect(page.locator('.admin__main'), route).toBeVisible();
      await expect(page.locator('.admin__main'), route).not.toContainText('Application error:');
    }
    await page.goto(base + '/files');
    const side = page.locator('.noriva-service-nav');
    await expect(side).toBeVisible();
    await expect(side.locator('a')).toHaveCount(36);
    const title = lang === 'ar' ? 'الملفات وروابط المنيو' : 'Files and menu links';
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    const layout = await page.evaluate(() => ({
      sidebar: document.querySelector('.admin__sidebar')!.getBoundingClientRect().left,
      main: document.querySelector('.admin__main')!.getBoundingClientRect().left,
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    expect(lang === 'ar' ? layout.sidebar > layout.main : layout.sidebar < layout.main).toBeTruthy();
    expect(layout.overflow).toBeLessThanOrEqual(1);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/loyalty?ui=ar');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});
