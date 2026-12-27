import { test, expect } from '@playwright/test';

test('bilingual price and new-dish filters remain read-only and usable on mobile and desktop', async ({ page }) => {
  for (const { lang, viewport, budget, label, all, fresh } of [
    { lang: 'ar', viewport: { width: 390, height: 844 }, budget: 'حسب السعر', label: 'أقصى سعر معروض', all: 'الكل', fresh: 'جديد عندنا' },
    { lang: 'en', viewport: { width: 1440, height: 900 }, budget: 'By price', label: 'Maximum displayed price', all: 'All', fresh: 'New dishes' },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/m/DEM001?lang=' + lang);
    const filters = page.locator('[data-menu-filter]');
    await filters.filter({ hasText: budget }).click();
    await expect(filters.filter({ hasText: budget })).toHaveAttribute('aria-pressed', 'true');
    const input = page.getByLabel(label, { exact: false });
    await input.fill('invalid');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByRole('alert').filter({ hasText: /أدخل مبلغًا صحيحًا|Enter a valid amount/ })).toBeVisible();
    await input.fill(lang === 'ar' ? '٢٥٫٥٠' : '25.50');
    await expect(input).toHaveAttribute('aria-invalid', 'false');
    await filters.filter({ hasText: fresh }).click();
    await expect(filters.filter({ hasText: fresh })).toHaveAttribute('aria-pressed', 'true');
    await expect(input).toHaveCount(0);
    await filters.filter({ hasText: new RegExp('^' + all + '$') }).click();
    await expect(filters.filter({ hasText: new RegExp('^' + all + '$') })).toHaveAttribute('aria-pressed', 'true');
  }
});
