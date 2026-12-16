import { expect, test } from '@playwright/test';
import { Client } from 'pg';
import path from 'node:path';
import { signIn } from './support/admin';

const db = new Client({ connectionString: process.env.DATABASE_URL });
const slug = 'noriva-global-marketing-e2e';
const publicId = 'NRMK01';
const screenshotDir = process.env.QA_SCREENSHOT_DIR || '';
let fixtureCreated = false;

test.describe('Global Marketing Integrations (Metricool), Delivery Platforms & Visual QA', () => {
  test.beforeAll(async () => {
    await db.connect();
    await db.query('BEGIN');
    try {
      await db.query('DELETE FROM businesses WHERE id = $1 OR "publicId" = $2', [slug, publicId]);
      await db.query(
        `INSERT INTO businesses
          (id, slug, "publicId", status, type, "templateKey", "nameAr", "nameEn", whatsapp, phone, "updatedAt")
          VALUES ($1, $1, $2, 'ACTIVE', 'RESTAURANT', 'street-food', 'تشيكنز بار اختبار عالمي', 'Chickens Bar Global QA', '+966500001122', '+966500001122', now())`,
        [slug, publicId],
      );
      await db.query(
        `INSERT INTO branches (id, "businessId", key, "nameAr", "nameEn", "updatedAt")
          VALUES ('glob-e2e-branch', $1, 'olaya', 'فرع العليا', 'Olaya Branch', now())`,
        [slug],
      );
      await db.query(
        `INSERT INTO menus (id, "businessId", key, status, "titleAr", "titleEn", "updatedAt")
          VALUES ('glob-e2e-menu', $1, 'main', 'ACTIVE', 'القائمة', 'Menu', now())`,
        [slug],
      );
      await db.query(
        `INSERT INTO menu_versions (id, "menuId", version, "publishedAt")
          VALUES ('glob-e2e-ver', 'glob-e2e-menu', 1, now())`,
      );
      await db.query(
        `UPDATE menus SET "currentVersionId" = 'glob-e2e-ver' WHERE id = 'glob-e2e-menu'`,
      );
      await db.query(
        `INSERT INTO menu_categories (id, "businessId", "menuId", key, "nameAr", "nameEn", "updatedAt")
          VALUES ('glob-e2e-cat', $1, 'glob-e2e-menu', 'grills', 'المشويات', 'Grills', now())`,
        [slug],
      );
      await db.query(
        `INSERT INTO menu_items (id, "businessId", "categoryId", "itemCode", "nameAr", "nameEn", "descriptionAr", "priceMinor", "costMinor", "isFeatured", "updatedAt")
          VALUES ('glob-e2e-item-1', $1, 'glob-e2e-cat', 'CHICK-01', 'نصف دجاج على الفحم', 'Half Charcoal Chicken', 'مشوي طازج على الفحم', 3900, 1600, true, now())`,
        [slug],
      );
      await db.query(
        `INSERT INTO branch_channel_configs
          (id, "businessId", "branchId", channel, "isEnabled", "showOnStorefront", "platformRestaurantId", "storeUrl", "orderingUrl", "commissionBps", "feeTaxBps", "utmSource", "utmMedium", "utmCampaign", "updatedAt")
          VALUES
            ('glob-e2e-hs', $1, NULL, 'HungerStation', true, true, 'HS-CB-1', 'https://hungerstation.com/sa-ar/restaurant/chickens-bar', 'https://hungerstation.com/sa-ar/restaurant/chickens-bar/order', 2100, 1500, 'digital_menu', 'delivery_platform', 'global_qa', now()),
            ('glob-e2e-jz', $1, NULL, 'Jahez', true, true, 'JZ-CB-2', 'https://jahez.net/chickens-bar', 'https://jahez.net/chickens-bar/order', 1900, 1500, 'digital_menu', 'delivery_platform', 'global_qa', now())`,
        [slug],
      );
      await db.query(
        `INSERT INTO marketing_integrations
          (id, "businessId", "branchId", "scopeKey", provider, "isEnabled", "brandId", "trackingId", "scriptUrl", "consentRequired", "respectDnt", "verificationStatus", "updatedAt")
          VALUES
            ('glob-e2e-metricool', $1, NULL, '__business__', 'metricool', true, '8966832', '6be60e01c37b4473e7937042a3031a2c', 'https://tracker.metricool.com/resources/be.js', true, true, 'CONFIGURED', now()),
            ('glob-e2e-gsc', $1, NULL, '__business__', 'gsc', true, NULL, 'noriva_global_gsc_token_2026', NULL, false, true, 'VERIFIED', now())`,
        [slug],
      );
      await db.query('COMMIT');
      fixtureCreated = true;
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    }
  });

  test.afterAll(async () => {
    try {
      if (fixtureCreated) {
        await db.query('DELETE FROM businesses WHERE id = $1 AND "publicId" = $2', [slug, publicId]);
      }
    } finally {
      await db.end();
    }
  });

  test('enforces consent-gated Metricool tracking, cross-restaurant isolation, /go click tracking, and renders Marketing & Delivery dashboards', async ({
    page,
  }) => {
    const metricoolRequests: string[] = [];
    await page.route('https://tracker.metricool.com/resources/be.js', async (route) => {
      metricoolRequests.push(route.request().url());
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.__metricoolHashes = []; window.beTracker = { t: function(opts){ window.__metricoolHashes.push(opts && opts.hash); } };',
      });
    });

    // 1. Mobile Arabic RTL + Privacy Consent + Official Metricool initialization
    await page.goto(`/m/${publicId}?lang=ar&utm_source=instagram&utm_medium=social&utm_campaign=global_launch`);
    await expect(page.locator('[data-profile-root]')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('meta[name="google-site-verification"]')).toHaveAttribute(
      'content',
      'noriva_global_gsc_token_2026',
    );

    const consentBanner = page.locator('[data-tracking-consent-banner]');
    await expect(consentBanner).toBeVisible();
    expect(metricoolRequests).toHaveLength(0);

    await page.locator('[data-consent-accept]').click();
    await expect(consentBanner).toBeHidden();
    await expect(page.locator('[data-marketing-trackers]')).toHaveAttribute('data-trackers-active', /metricool/);
    expect(metricoolRequests).toEqual(['https://tracker.metricool.com/resources/be.js']);
    const hashes = await page.evaluate(
      () => (window as unknown as { __metricoolHashes?: string[] }).__metricoolHashes ?? [],
    );
    expect(hashes).toEqual(['6be60e01c37b4473e7937042a3031a2c']);

    if (screenshotDir) {
      await page.screenshot({ path: path.join(screenshotDir, 'qa-storefront-mobile.png'), fullPage: false });
    }

    // 2. Strict Tenant Isolation: /m/DEM001 must NEVER load Metricool
    const countBefore = metricoolRequests.length;
    await page.goto('/m/DEM001?lang=ar');
    await expect(page.locator('[data-profile-root]')).toBeVisible();
    await expect(page.locator('[data-marketing-trackers]')).toHaveCount(0);
    expect(metricoolRequests.length).toBe(countBefore);

    // 3. Outbound Delivery Platform click redirect with UTM + strict separation from confirmed orders
    const redirectResp = await page.request.get(`/go/${publicId}/hungerstation?utm_source=qr&utm_campaign=launch`, {
      maxRedirects: 0,
    });
    expect(redirectResp.status()).toBe(302);
    const loc = redirectResp.headers()['location'] ?? '';
    expect(loc).toContain('hungerstation.com/sa-ar/restaurant/chickens-bar/order');
    expect(loc).toContain('utm_source=qr');
    expect(loc).toContain('utm_campaign=launch');

    const [clickRes, orderRes] = await Promise.all([
      db.query('SELECT count(*)::int AS c FROM channel_click_events WHERE "businessId" = $1 AND channel = $2', [
        slug,
        'HungerStation',
      ]),
      db.query('SELECT count(*)::int AS c FROM customer_orders WHERE "businessId" = $1', [slug]),
    ]);
    expect(clickRes.rows[0]?.c).toBeGreaterThanOrEqual(1);
    expect(orderRes.rows[0]?.c).toBe(0);

    // 4. Desktop English LTR check + zero horizontal overflow + Visual QA screenshots
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/m/${publicId}?lang=en`);
    await expect(page.locator('[data-profile-root]')).toHaveAttribute('dir', 'ltr');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    if (screenshotDir) {
      await page.screenshot({ path: path.join(screenshotDir, 'qa-storefront-desktop-en.png'), fullPage: false });
    }

    // 5. Admin Dashboards (Global + Per-Restaurant Delivery Platforms & Marketing Center)
    await signIn(page);

    await page.goto(`/admin/businesses/${slug}/channels`);
    await expect(page.getByText('HungerStation').first()).toBeVisible();
    await expect(page.getByText('Noon Food').first()).toBeVisible();
    await expect(page.getByText('Deliverect').first()).toBeVisible();
    await expect(page.getByText('1. رابط الطلب الخارجي').first()).toBeVisible();
    await expect(page.getByRole('form', { name: 'إضافة منصة توصيل مخصصة' })).toBeVisible();
    if (screenshotDir) {
      await page.screenshot({ path: path.join(screenshotDir, 'qa-admin-channels-desktop.png'), fullPage: false });
    }

    const qrResp = await page.request.get(`/admin/businesses/${slug}/channels/qr?channel=HungerStation`);
    expect(qrResp.status()).toBe(200);
    expect(qrResp.headers()['content-type'] ?? '').toContain('image/svg+xml');
    expect(await qrResp.text()).toContain('<svg');

    await page.goto('/admin/delivery-platforms');
    await expect(page.getByText('تشيكنز بار اختبار عالمي').first()).toBeVisible();
    if (screenshotDir) {
      await page.screenshot({ path: path.join(screenshotDir, 'qa-admin-delivery-hub-desktop.png'), fullPage: false });
    }

    await page.goto(`/admin/businesses/${slug}/marketing`);
    await expect(page.getByText('Metricool').first()).toBeVisible();
    await expect(page.getByText('Google Analytics 4').first()).toBeVisible();
    await expect(page.getByText('Microsoft Clarity').first()).toBeVisible();
    await expect(page.getByText('WhatsApp Business').first()).toBeVisible();
    if (screenshotDir) {
      await page.screenshot({ path: path.join(screenshotDir, 'qa-admin-marketing-desktop.png'), fullPage: false });
    }

    await page.goto('/admin/marketing');
    await expect(page.getByText('تشيكنز بار اختبار عالمي').first()).toBeVisible();
    if (screenshotDir) {
      await page.screenshot({ path: path.join(screenshotDir, 'qa-admin-marketing-hub-desktop.png'), fullPage: false });
    }
  });
});
