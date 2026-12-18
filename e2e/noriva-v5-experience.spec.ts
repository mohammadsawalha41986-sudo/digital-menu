import { test, expect } from '@playwright/test';
import path from 'node:path';
import { signIn } from './support/admin';

const SCREENSHOT_DIR = process.env.QA_SCREENSHOT_DIR || '';

test.describe('NORIVA Digital Menu V5 — Visual Studio, 10 Premium Themes & Customer Experience', () => {
  test('renders NORIVA Visual Studio with 10 themes, live multi-device preview, combo builder, favorites, and captures flagship archetype screenshots', async ({
    page,
  }) => {
    await signIn(page);

    // Locate seeded Sabah El Lail (SBH001) business ID via Restaurants page
    await page.goto('/admin/businesses');
    const sabahLink = page.locator('a[href^="/admin/businesses/"]', { hasText: /Sabah|صباح/i }).first();
    await expect(sabahLink).toBeVisible();
    const href = await sabahLink.getAttribute('href');
    expect(href).toBeTruthy();
    const businessId = href!.split('/')[3]!;

    // 1. Open NORIVA Visual Studio on desktop viewport
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/admin/businesses/${businessId}/design`);
    await expect(page.locator('[data-v5-visual-studio]')).toBeVisible();
    await expect(page.locator('[data-v5-theme-card]')).toHaveCount(10);

    if (SCREENSHOT_DIR) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'v5-visual-studio-desktop.png'),
        fullPage: false,
      });
    }

    // Also verify Internal Menu Engineering panel on Analytics page
    await page.goto(`/admin/businesses/${businessId}/analytics`);
    await expect(page.locator('[data-menu-engineering]')).toBeVisible();

    // 2. Preview flagship themes on Mobile (390x844) via authenticated staff preview (zero mutation!)
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });

    // A. Arabian Premium (Asad Al Hamra archetype) — Arabic RTL
    await page.goto(`/admin/preview/${businessId}?v5Theme=arabian-premium&lang=ar`);
    await expect(page.locator('[data-v5-theme="arabian-premium"]')).toBeVisible();
    await expect(page.locator('[data-v5-category-rail="circles"]')).toBeVisible();
    await expect(page.locator('[data-v5-bottom-nav]')).toBeVisible();
    // Dismiss welcome greeting if shown
    const startBtn = page.getByRole('button', { name: /ابدأ التصفح|Start browsing/i });
    if (await startBtn.isVisible().catch(() => false)) await startBtn.click();

    if (SCREENSHOT_DIR) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'v5-arabian-premium-mobile.png'),
        fullPage: false,
      });
    }

    // Test Combo Builder modal & Utility modal (Favorites + Privacy)
    const comboBtn = page.locator('[data-v5-combo-cta] button');
    if (await comboBtn.isVisible().catch(() => false)) {
      await comboBtn.click();
      await expect(page.locator('[data-v5-combo-modal]')).toBeVisible();
      await page.locator('[data-v5-combo-modal] button[aria-label]').first().click();
    }

    await page.locator('[data-v5-bottom-nav] button', { hasText: /المزيد|More/i }).click();
    await expect(page.locator('[data-v5-utility-modal="more"]')).toBeVisible();
    await page.locator('[data-v5-utility-modal] button', { hasText: /الخصوصية|Privacy/i }).click();
    await expect(page.locator('[data-v5-utility-modal="privacy"]')).toBeVisible();
    await page.locator('[data-v5-utility-modal] button[aria-label]').first().click();

    // B. Modern Casual (Sabah Al Leil archetype) — Arabic RTL
    await page.goto(`/admin/preview/${businessId}?v5Theme=modern-casual&lang=ar`);
    await expect(page.locator('[data-v5-theme="modern-casual"]')).toBeVisible();
    if (await startBtn.isVisible().catch(() => false)) await startBtn.click();
    if (SCREENSHOT_DIR) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'v5-modern-casual-mobile.png'),
        fullPage: false,
      });
    }

    // C. Cinematic Dark (Chickens Bar archetype) — Arabic RTL with Visual Tiles
    await page.goto(`/admin/preview/${businessId}?v5Theme=cinematic-dark&lang=ar`);
    await expect(page.locator('[data-v5-theme="cinematic-dark"]')).toBeVisible();
    await expect(page.locator('[data-v5-category-rail="tiles"]')).toBeVisible();
    if (await startBtn.isVisible().catch(() => false)) await startBtn.click();
    if (SCREENSHOT_DIR) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'v5-cinematic-dark-mobile.png'),
        fullPage: false,
      });
    }

    // D. Cloud Kitchen Express (Al Shalla archetype) — English LTR, hides dine-in location
    await page.goto(`/admin/preview/${businessId}?v5Theme=cloud-kitchen-express&lang=en`);
    await expect(page.locator('[data-v5-theme="cloud-kitchen-express"]')).toBeVisible();
    if (await startBtn.isVisible().catch(() => false)) await startBtn.click();
    if (SCREENSHOT_DIR) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'v5-cloud-kitchen-mobile-en.png'),
        fullPage: false,
      });
    }

    // E. Desktop Arabic preview of Arabian Premium
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/admin/preview/${businessId}?v5Theme=arabian-premium&lang=ar`);
    await expect(page.locator('[data-v5-theme="arabian-premium"]')).toBeVisible();
    if (await startBtn.isVisible().catch(() => false)) await startBtn.click();
    if (SCREENSHOT_DIR) {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, 'v5-arabian-premium-desktop.png'),
        fullPage: false,
      });
    }

    expect(consoleErrors).toEqual([]);
  });
});
