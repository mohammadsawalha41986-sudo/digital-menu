import { expect, test } from '@playwright/test';
import { signIn } from './support/admin';

test('admin language changes the actual files page and remains selected across real pages', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/businesses');
  const href = await page.locator('a[href^="/admin/businesses/"]').evaluateAll(links =>
    links.map(link => link.getAttribute('href') ?? '').find(path => /^\/admin\/businesses\/[^/]+$/.test(path) && !path.endsWith('/new')));
  expect(href).toBeTruthy();
  await page.goto(href + '/files?source=language-test');
  const shell = page.locator('.admin[data-admin-locale]');
  const switcher = page.getByRole('group', { name: /Admin language/ });
  await switcher.getByRole('button', { name: 'العربية' }).click();
  await expect(shell).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'الملفات وروابط المنيو' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'رفع ملف PDF أو استبداله' })).toBeVisible();
  expect(new URL(page.url()).searchParams.get('source')).toBe('language-test');
  await page.goto(href + '/banners');
  await expect(shell).toHaveAttribute('data-admin-locale', 'ar');
  await expect(page.getByRole('heading', { name: 'البنرات الإعلانية' })).toBeVisible();
  await page.goto(href + '/files');
  await switcher.getByRole('button', { name: 'English' }).click();
  await expect(shell).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Files and menu links' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Upload or replace a PDF' })).toBeVisible();
});
