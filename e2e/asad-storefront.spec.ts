import { expect, test } from '@playwright/test';
import { Client } from 'pg';
import { readFile } from 'node:fs/promises';
import { signIn } from './support/admin';

const db = new Client({ connectionString: process.env.DATABASE_URL });
const slug = 'asad-v2-browser-fixture';
const publicId = 'DG9PP1';
let fixtureCreated = false;

test.describe('Asad storefront', () => {
  test.beforeAll(async () => {
    await db.connect();
    await db.query('BEGIN');
    try {
      await db.query(
        `INSERT INTO businesses
          (id, slug, "publicId", status, type, "templateKey", "nameAr", "nameEn", whatsapp, "updatedAt")
          VALUES ($1, $1, $2, 'ACTIVE', 'RESTAURANT', 'street-food', 'أسد الحمرا', 'Asad Al Hamra', '+966500000000', now())`,
        [slug, publicId],
      );
      await db.query(
        `INSERT INTO menus (id, "businessId", key, status, "titleAr", "titleEn", "updatedAt")
          VALUES ('asad-e2e-menu', $1, 'main', 'ACTIVE', 'المنيو', 'Menu', now())`,
        [slug],
      );
      await db.query(
        `INSERT INTO menu_versions (id, "menuId", version, "publishedAt")
          VALUES ('asad-e2e-version', 'asad-e2e-menu', 1, now())`,
      );
      await db.query(
        `UPDATE menus SET "currentVersionId" = 'asad-e2e-version' WHERE id = 'asad-e2e-menu'`,
      );
      await db.query(
        `INSERT INTO menu_categories (id, "businessId", "menuId", key, "nameAr", "nameEn", "updatedAt")
          VALUES ('asad-e2e-chicken', $1, 'asad-e2e-menu', 'chicken', 'دجاج الفحم', 'Charcoal chicken', now())`,
        [slug],
      );
      await db.query(
        `INSERT INTO menu_items (id, "businessId", "categoryId", "itemCode", "nameAr", "nameEn", "priceMinor", "isFeatured", tags, "updatedAt")
          VALUES ('asad-e2e-item', $1, 'asad-e2e-chicken', 'CHICKEN', 'نصف دجاج على الفحم', 'Half charcoal chicken', 3700, true, ARRAY['individual-meal'], now())`,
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
      if (fixtureCreated) await db.query('DELETE FROM businesses WHERE id = $1 AND "publicId" = $2', [slug, publicId]);
    } finally {
      await db.end();
    }
  });

  test('supports bilingual navigation, cart and persistent channel publishing data', async ({ page }) => {
    await page.goto(`/m/${publicId}?lang=ar`);
    const storefront = page.locator('[data-asad-menu]');
    const dock = storefront.getByRole('navigation', { name: 'التنقل الرئيسي' });

    await expect(page.locator('[data-profile-root]')).toHaveAttribute('dir', 'rtl');
    await expect(dock).toBeVisible();
    await storefront.locator('.asad-tiles').getByRole('link', { name: 'الوجبات الفردية' }).click();
    await expect(page.locator('[data-category-rail]').getByRole('button', { name: 'الوجبات الفردية' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#smart-individual [data-price]')).toHaveCount(1);

    await dock.getByRole('button', { name: 'السلة' }).click();
    await expect(page.getByRole('button', { name: 'إغلاق السلة' })).toBeVisible();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/m/${publicId}?lang=en`);
    await expect(page.locator('[data-profile-root]')).toHaveAttribute('dir', 'ltr');
    await expect(storefront.locator('.asad-dock')).toBeHidden();
    await expect(storefront.getByRole('heading', { name: 'Corporate catering & gatherings' })).toBeVisible();

    await page.goto('/m/DEM001?lang=en');
    await expect(page.locator('[data-profile-root]')).toBeVisible();
    await expect(storefront).toHaveCount(0);

    await signIn(page);
    await page.goto(`/admin/businesses/${slug}/channel-pricing`);
    const listing = page.getByRole('form', { name: 'إعداد الصنف في القناة' });
    for (const [field, value] of Object.entries({
      price: '42', discount: '2', delivery: '7', fixedPayment: '0',
      commission: '21', payment: '2.5', feeTax: '15',
    })) await listing.locator(`[name="${field}"]`).fill(value);
    await listing.getByRole('button', { name: 'حفظ إعداد القناة' }).click();
    await expect(listing.getByRole('status')).toHaveText('تم حفظ تسعير الصنف للقناة.');
    await page.reload();
    await expect(listing.locator('[name="price"]')).toHaveValue('42');
    await listing.locator('[name="price"]').fill('43');
    await listing.getByRole('button', { name: 'حفظ إعداد القناة' }).click();
    await expect(page.getByRole('row', { name: /HungerStation/ }).getByRole('cell', { name: '43', exact: true })).toBeVisible();

    const downloadReady = page.waitForEvent('download');
    await page.getByRole('link', { name: /تنزيل كتالوج HungerStation/ }).click();
    const download = await downloadReady;
    expect(download.suggestedFilename()).toBe('asad-channel-catalogue.csv');
    expect(await readFile(await download.path(), 'utf8')).toContain('SAR,43,2,yes');

    await page.goto(`/m/${publicId}?lang=en`);
    await expect(page.locator('#chicken [data-price]')).toContainText('37');
  });
});
