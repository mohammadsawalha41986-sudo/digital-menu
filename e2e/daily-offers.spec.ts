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

  await page.goto(`${href}/offers?ui=en`);
  const display = page.locator('section.admin__panel').filter({has:page.getByRole('heading',{name:'Daily offer display',exact:true})});
  const mobile = display.locator('select[name="mobile"]');
  const desktop = display.locator('select[name="desktop"]');
  const visible = display.locator('input[type=checkbox][name=visible]');
  const oldVisible = await visible.isChecked();
  const oldMobile = await mobile.inputValue();
  const oldDesktop = await desktop.inputValue();
  try {
    await visible.check();
    await mobile.selectOption('list');
    await desktop.selectOption('carousel');
    await display.getByRole('button',{name:'Publish daily offer layout'}).click();
    await expect(display.getByRole('status')).toContainText('Daily offer layout published');
    await page.reload();
    await expect(visible).toBeChecked();
    await expect(mobile).toHaveValue('list');
    await expect(desktop).toHaveValue('carousel');
    const layoutPreview = new URL(previewHref!, 'http://localhost');
    layoutPreview.searchParams.delete('draft');
    await page.goto(layoutPreview.pathname + layoutPreview.search);
    const daily = page.locator('#daily-offers');
    await expect(daily).toHaveAttribute('data-daily-mobile','list');
    await expect(daily).toHaveAttribute('data-daily-desktop','carousel');
    await expect(daily.locator(`[data-offer="${key}"]`)).toBeVisible();
    await expect(daily.locator('.sf-daily-card').first()).toHaveCSS('flex-direction','row');
    await page.setViewportSize({width:1440,height:900});
    await expect(daily.locator('.sf-daily-grid')).toHaveCSS('grid-auto-flow','column');
  } finally {
    await page.goto(`${href}/offers?ui=en`);
    await visible.setChecked(oldVisible);
    await mobile.selectOption(oldMobile);
    await desktop.selectOption(oldDesktop);
    await display.getByRole('button',{name:'Publish daily offer layout'}).click();
    await expect(display.getByRole('status')).toContainText('Daily offer layout published');
  }
});
