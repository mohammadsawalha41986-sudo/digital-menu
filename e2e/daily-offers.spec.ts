import { expect, test } from '@playwright/test';
import { signIn } from './support/admin';

test('daily offers can copy a menu item, upload a custom image, set prices and preview without publishing', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/businesses');
  const href = await page.locator('a[href="/m/DEM001"]').first().evaluate(link =>
    link.closest('article')?.querySelector('a[href^="/admin/businesses/"]')?.getAttribute('href') ?? '',
  );
  await page.goto(`${href}/offers?ui=en`);
  await expect(page.getByRole('heading', {name:'Manage daily offers'})).toBeVisible();
  const editor = page.locator('#offer-editor');
  const itemSelect = editor.getByLabel('Select an item or create a custom meal');
  const itemValue = await itemSelect.locator('option').nth(1).getAttribute('value');
  expect(itemValue).toBeTruthy();
  await itemSelect.selectOption(itemValue!);
  await expect(editor.locator('[name="titleAr"]')).not.toHaveValue('');
  await editor.locator('[name="titleAr"]').fill('وجبة اختبار يومية');
  await editor.locator('[name="titleEn"]').fill('Daily test meal');
  await editor.locator('[name="originalPrice"]').fill('50');
  await editor.locator('[name="offerPrice"]').fill('35');
  await editor.locator('[name="offerImage"]').setInputFiles('public/sabah/assets/menu/dish_broasted_cut.png');
  await expect(editor.getByAltText('New image preview')).toBeVisible();
  const key = await editor.locator('[name="key"]').inputValue();
  await editor.getByRole('button', {name:/Save offer/}).click();
  await expect(editor.getByRole('status')).toContainText('Offer saved');
  const row = page.locator(`[data-offer-admin="${key}"]`);
  await expect(row).toContainText('Disabled');
  await expect(row).toContainText('35');
  await expect(row.locator('img')).toBeVisible();
  const previewHref = await row.getByRole('link', {name:/Preview/}).getAttribute('href');
  expect(previewHref).toBeTruthy();
  await page.goto(previewHref!);
  await expect(page.locator(`#daily-offers [data-offer="${key}"]`)).toBeVisible();
  await page.goto('/m/DEM001');
  await expect(page.locator(`[data-offer="${key}"]`)).toHaveCount(0);
});
