import { devices, expect, test, type Page } from '@playwright/test';

/**
 * The welcome message a visitor sees when the menu opens: what it says, that it
 * appears in the middle of the page with large text, that the menu stays usable
 * around it, that it leaves on its own, and that it is shown once per visit.
 */

const MENU = '/m/SBH001';

/** Resolves once the page's scripts are attached (the install offer marks it). */
async function ready(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.installReady === 'true')).toBe(true);
}

test.describe('the welcome message', () => {
  test('greets an Arabic visitor in large text, in the middle of the page', async ({ page }) => {
    await page.goto(`${MENU}?lang=ar`);
    const welcome = page.locator('[data-welcome]');
    await expect(welcome).toBeVisible();
    await expect(welcome).toHaveAttribute('dir', 'rtl');
    await expect(welcome.getByRole('heading', { name: 'أهلاً بمن زارنا' })).toBeVisible();
    await expect(welcome).toContainText('مطعم صباح الليل');

    // Large, and centred on the page.
    const size = await welcome.getByRole('heading').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(28);
    const box = await welcome.locator('.sf-welcome__card').boundingBox();
    const viewport = page.viewportSize();
    expect(box).not.toBeNull();
    expect(viewport).not.toBeNull();
    expect(Math.abs(box!.x + box!.width / 2 - viewport!.width / 2)).toBeLessThan(4);
  });

  test('uses the restaurant theme for the welcome card and action', async ({ page }) => {
    await page.goto(`${MENU}?lang=ar`);
    const welcome = page.locator('[data-welcome]');
    await expect(welcome).toBeVisible();
    const colors = await welcome.evaluate((el) => {
      const card = el.querySelector<HTMLElement>('.sf-welcome__card')!;
      const action = el.querySelector<HTMLElement>('.sf-welcome__start')!;
      const probe = document.createElement('span');
      el.append(probe);
      probe.style.backgroundColor = 'var(--brand-color-background)';
      const background = getComputedStyle(probe).backgroundColor;
      probe.style.backgroundColor = 'var(--brand-color-primary)';
      const primary = getComputedStyle(probe).backgroundColor;
      probe.style.color = 'var(--brand-color-on-primary)';
      const foreground = getComputedStyle(probe).color;
      probe.remove();
      return {
        expected: [background, primary, foreground],
        actual: [getComputedStyle(card).backgroundColor, getComputedStyle(action).backgroundColor, getComputedStyle(action).color],
      };
    });
    expect(colors.actual).toEqual(colors.expected);
  });

  test('greets an English visitor in English, left to right', async ({ page }) => {
    await page.goto(`${MENU}?lang=en`);
    const welcome = page.locator('[data-welcome]');
    await expect(welcome).toBeVisible();
    await expect(welcome).toHaveAttribute('dir', 'ltr');
    await expect(welcome.getByRole('heading', { name: 'Welcome to everyone who visits us' })).toBeVisible();
  });

  test('leaves on its own after a few seconds', async ({ page }) => {
    await page.goto(`${MENU}?lang=ar`);
    await expect(page.locator('[data-welcome]')).toBeVisible();
    await expect(page.locator('[data-welcome]')).toHaveCount(0, { timeout: 15_000 });
  });

  test('does not stop the visitor: a dish opens while the message is up', async ({ page }) => {
    await page.goto(`${MENU}?lang=ar`);
    await expect(page.locator('[data-welcome]')).toBeVisible();
    await page.locator('#menu-items-container [data-item]').first().getByRole('button').last().click();
    await expect(page.getByRole('button', { name: /إضافة إلى الطلب/ })).toBeVisible();
  });

  test('its button closes it', async ({ page }) => {
    await page.goto(`${MENU}?lang=ar`);
    await expect(page.locator('[data-welcome]')).toBeVisible();
    await page.getByRole('button', { name: 'ابدأ التصفح' }).click();
    await expect(page.locator('[data-welcome]')).toHaveCount(0);
  });

  test('is shown once per visit: a reload does not repeat it, a new visit does', async ({ browser }) => {
    const context = await browser.newContext({ ...devices['Pixel 7'] });

    const first = await context.newPage();
    await first.goto(`${MENU}?lang=ar`);
    await expect(first.locator('[data-welcome]')).toBeVisible();
    await first.getByRole('button', { name: 'ابدأ التصفح' }).click();
    await first.reload();
    await ready(first);
    await expect(first.locator('[data-welcome]')).toHaveCount(0);

    // A new tab is a new visit.
    const second = await context.newPage();
    await second.goto(`${MENU}?lang=ar`);
    await expect(second.locator('[data-welcome]')).toBeVisible();
    await context.close();
  });
});
