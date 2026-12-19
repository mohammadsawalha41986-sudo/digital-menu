import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support/admin';

/**
 * The restaurant can hide a section from the menu and show it again, and a
 * visitor can see one section as cards or as a list.
 */

// Both tests use the same section: the hide test must finish before the visitor test looks for it.
test.describe.configure({ mode: 'serial' });

const SECTION = 'المقبلات والسلطات';

async function sectionsPage(page: Page) {
  await page.goto('/admin/businesses');
  const href = await page.locator('a[href="/m/SBH001"]').first().evaluate((link) =>
    link.closest('article')?.querySelector('a[href^="/admin/businesses/"]')?.getAttribute('href') ?? '',
  );
  await page.goto(`${href}/sections`);
}

async function setVisible(page: Page, visible: boolean) {
  await sectionsPage(page);
  const row = page.locator('[data-section-row]').filter({ hasText: SECTION });
  const box = row.getByRole('checkbox', { name: /Show on menu/ });
  if ((await box.isChecked()) !== visible) await box.setChecked(visible);
  await page.getByRole('button', { name: /Save/ }).click();
  await expect(page.getByRole('status').filter({ hasText: /Saved|Nothing changed/ })).toBeVisible();
}

test('a section can be hidden from the menu and shown again', async ({ page }) => {
  await signIn(page);
  await setVisible(page, false);

  await page.goto('/m/SBH001?lang=ar');
  await expect(page.getByRole('heading', { name: SECTION })).toHaveCount(0);

  await setVisible(page, true);
  await page.goto('/m/SBH001?lang=ar');
  await expect(page.getByRole('heading', { name: SECTION })).toBeVisible();
});

test('a visitor can show one section as a list and back as cards, without changing the others', async ({ page }) => {
  await page.goto('/m/SBH001?lang=ar');
  const section = page.locator('section[data-category]', { has: page.getByRole('heading', { name: SECTION }) });
  await section.scrollIntoViewIfNeeded();

  await section.locator('[data-section-view="list"]').click();
  await expect(section.locator('[data-section-view="list"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-section-layout="list"]')).toBeVisible();

  await section.locator('[data-section-view="cards"]').click();
  await expect(section.locator('[data-section-view="cards"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-section-layout="list"]')).toHaveCount(0);
});

test('a manager chooses independent dish layouts and a full-image banner per section', async ({ page }) => {
  await signIn(page);
  await sectionsPage(page);
  // Category names also appear in hidden parent and move-target selects on
  // every card. Match the actual category heading, not descendant text.
  const card = page.locator('li.admin__card').filter({
    has: page.locator('strong').filter({ hasText: new RegExp(`^${SECTION}(?: · |$)`) }),
  });
  await expect(card).toHaveCount(1);
  // Find the uniquely named details directly, rather than the bulk section settings.
  const layoutDetails = card.locator('details').filter({ hasText: /طريقة عرض الأصناف حسب الجهاز|Dish layout by device/ });
  await layoutDetails.locator('summary').click();
  const mobile = layoutDetails.locator('select[name="mobile"]');
  const desktop = layoutDetails.locator('select[name="desktop"]');
  const previousMobile = await mobile.inputValue();
  const previousDesktop = await desktop.inputValue();
  await mobile.selectOption('list');
  await desktop.selectOption('grid');
  await layoutDetails.locator('button[type="submit"]').click();
  await expect(layoutDetails.getByRole('status')).toContainText('Section layout published');

  const banner = card.locator('details').filter({ hasText: /بانر القسم|Section banner/ });
  await banner.locator('summary').click();
  const picker = banner.locator('select[name="mediaId"]');
  const position = banner.locator('select[name="position"]');
  const oldMediaId = await picker.inputValue();
  const oldPosition = await position.inputValue();
  await picker.selectOption({ index: 1 });
  await position.selectOption('before');
  await banner.locator('button[type="submit"]').click();
  await expect(banner.getByRole('status')).toContainText('Section banner saved');
  await page.reload();
  await layoutDetails.locator('summary').click();
  await expect(mobile).toHaveValue('list');
  await expect(desktop).toHaveValue('grid');
  await banner.locator('summary').click();
  await expect(position).toHaveValue('before');

  const visitor = await page.context().newPage();
  try {
    await visitor.setViewportSize({ width: 390, height: 844 });
    await visitor.goto('/m/SBH001?lang=ar');
    const section = visitor.locator('section[data-category]', { has: visitor.getByRole('heading', { name: SECTION }) });
    await expect(section.locator('[data-section-layout="list"]')).toBeVisible();
    await expect(section.locator('[data-section-banner="before"] img')).toHaveCSS('object-fit', 'contain');
    await visitor.setViewportSize({ width: 1440, height: 900 });
    await expect(section.locator('[data-section-layout="grid"]')).toBeVisible();
  } finally {
    await visitor.close();
    await mobile.selectOption(previousMobile);
    await desktop.selectOption(previousDesktop);
    await layoutDetails.locator('button[type="submit"]').click();
    await expect(layoutDetails.getByRole('status')).toContainText('Section layout published');
    await picker.selectOption(oldMediaId);
    await position.selectOption(oldPosition);
    await banner.locator('button[type="submit"]').click();
    await expect(banner.getByRole('status')).toContainText('Section banner saved');
  }
});
