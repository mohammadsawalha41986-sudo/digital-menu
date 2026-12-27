import { test, expect } from '@playwright/test';
import { signIn } from './support/admin';

test('staff can simulate a campaign without changing the public menu', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/businesses');
  const link = page.locator('a[href^="/admin/businesses/"]', { hasText: /Demo Restaurant|مطعم النموذج/i }).first();
  const href = await link.getAttribute('href');
  expect(href).toBeTruthy();
  const businessId = href!.split('/')[3]!;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/admin/preview/' + businessId + '?campaign=family-night&lang=ar');
  const popup = page.locator('[data-noriva-offer-popup][open]');
  await expect(popup).toBeVisible();
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 600 }]) {
    await page.setViewportSize(viewport);
    const box = await popup.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(Math.min(viewport.width * 0.88, 352) + 1);
    expect(box!.height).toBeLessThanOrEqual(viewport.height * 0.72 + 1);
  }
  await expect(popup.getByRole('heading', { name: 'ليلة العائلة' })).toBeVisible();
  await popup.getByRole('button', { name: 'إغلاق العرض' }).click();
  await expect(popup).toHaveCount(0);
  await page.reload();
  await expect(popup).toBeVisible(); // preview is deliberately repeatable
  await page.goto('/m/DEM001?campaign=family-night&lang=ar');
  await expect(page.locator('[data-noriva-offer-popup][open]')).toHaveCount(0);
});
