import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support/admin';

async function upsellPage(page: Page) {
  await page.goto('/admin/businesses');
  const href = await page.locator('a[href="/m/DEM006"]').first().evaluate((link) =>
    link.closest('article')?.querySelector('a[href^="/admin/businesses/"]')?.getAttribute('href') ?? '',
  );
  await page.goto(`${href}/upsell`);
}

test('a dish suggests what the restaurant pairs with it, and new dishes are marked', async ({ page }) => {
  await signIn(page);
  await upsellPage(page);

  const rows = page.locator('[data-upsell]');
  const firstRow = rows.first();
  const second = rows.nth(1);
  const firstCode = await firstRow.getAttribute('data-upsell');
  const secondCode = await second.getAttribute('data-upsell');
  const secondName = (await second.locator('.upsell__name').textContent())?.trim() ?? '';

  // Searching must limit rendered forms without removing valid pairing options.
  await page.getByRole('searchbox', { name: /Search dishes/ }).fill(firstCode ?? '');
  await page.getByRole('form', { name: 'Filter suggestions' }).getByRole('button', { name: /Search/ }).click();
  const first = page.locator(`[data-upsell="${firstCode}"]`);
  await expect(first).toBeVisible();
  await expect(first.locator('select[name="pairsWith"]').first().locator(`option[value="${secondCode}"]`)).toHaveCount(1);
  await first.locator('select[name="pairsWith"]').first().selectOption(secondCode ?? '');
  await first.getByLabel('New').check();
  await first.getByRole('button', { name: /Save/ }).click();
  await expect(first.getByRole('status')).toContainText('Saved');
  await page.reload();
  await expect(first.locator('select[name="pairsWith"]').first()).toHaveValue(secondCode ?? '');

  await page.goto('/m/DEM006?lang=ar');
  const card = page.locator(`#menu-items-container [data-item="${firstCode}"]`);
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('[data-new]')).toBeVisible();

  // The dish sheet suggests the paired dish, and one tap adds it.
  await card.getByRole('button').last().click();
  const suggestion = page.locator(`[data-suggestion="${secondCode}"]`);
  await expect(suggestion).toContainText(secondName);
  // "Add" is the suggestion's own button; the photo and name open the dish.
  const add = suggestion.getByRole('button', { name: /^أضف/ });
  await add.click();
  await expect(add).toContainText('أُضيف');

  // Restore, so the suite is re-runnable.
  await upsellPage(page);
  const again = page.locator(`[data-upsell="${firstCode}"]`);
  await again.locator('select[name="pairsWith"]').first().selectOption('');
  await again.getByLabel('New').uncheck();
  await again.getByRole('button', { name: /Save/ }).click();
  await expect(again.getByRole('status')).toContainText('Saved');
});

test('unknown suggestion search shows a clear empty state', async ({ page }) => {
  await signIn(page);
  await upsellPage(page);
  await page.getByRole('searchbox', { name: /Search dishes/ }).fill('NO-SUCH-DISH-TEST-987654321');
  await page.getByRole('form', { name: 'Filter suggestions' }).getByRole('button', { name: /Search/ }).click();
  await expect(page.locator('[data-upsell]')).toHaveCount(0);
  await expect(page.getByText('لا توجد نتائج · No matching dishes')).toBeVisible();
  await page.getByRole('link', { name: /Clear/ }).click();
  await expect(page.locator('[data-upsell]').first()).toBeVisible();
  expect(await page.locator('[data-upsell]').count()).toBeLessThanOrEqual(12);
});
