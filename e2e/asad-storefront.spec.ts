import { expect, test } from '@playwright/test';
import ExcelJS from 'exceljs';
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
        `INSERT INTO menu_items (id, "businessId", "categoryId", "itemCode", "nameAr", "nameEn", "priceMinor", "isFeatured", tags, "ingredientsAr", "ingredientsEn", "updatedAt")
          VALUES ('asad-e2e-item', $1, 'asad-e2e-chicken', 'CHICKEN', 'نصف دجاج على الفحم', 'Half charcoal chicken', 3700, true, ARRAY['individual-meal', 'new'], 'ثوم', 'Garlic', now())`,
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

  test('supports bilingual navigation, cart and persistent channel publishing data', async ({ page, request }, testInfo) => {
    test.setTimeout(180_000);
    await page.goto(`/m/${publicId}?lang=ar`);
    const storefront = page.locator('[data-asad-menu]');
    const dock = storefront.getByRole('navigation', { name: 'التنقل الرئيسي' });

    await expect(page.locator('[data-profile-root]')).toHaveAttribute('dir', 'rtl');
    await expect(dock).toBeVisible();
    await expect(storefront.locator('#smart-recent').getByRole('heading', { name: 'جديدنا' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('asad-storefront-mobile-ar.png'), animations: 'disabled' });
    await storefront.locator('.asad-tiles').getByRole('link', { name: 'الوجبات الفردية' }).click();
    await expect(page.locator('[data-category-rail]').getByRole('button', { name: 'الوجبات الفردية' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#smart-individual [data-price]')).toHaveCount(1);

    await dock.getByRole('button', { name: 'السلة' }).click();
    await expect(page.getByRole('button', { name: 'إغلاق السلة' })).toBeVisible();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/m/${publicId}?lang=en`);
    await expect(page.locator('[data-profile-root]')).toHaveAttribute('dir', 'ltr');
    await expect(storefront.locator('.asad-dock')).toBeHidden();
    const desktopMenuLink = storefront.locator('header nav').getByRole('link', { name: 'Menu', exact: true });
    await expect(desktopMenuLink).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(storefront.locator('#hero button[title="التالي"]')).toHaveCount(0);
    await expect(storefront.getByRole('heading', { name: 'Corporate catering & gatherings' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('asad-storefront-desktop-en.png'), animations: 'disabled' });

    await storefront.locator('.asad-tiles').getByRole('link', { name: 'Charcoal chicken', exact: true }).click();
    await expect(page).toHaveURL(/\/category\/chicken\?lang=en/);
    await expect(page.getByRole('heading', { name: 'Charcoal chicken', level: 1 })).toBeVisible();
    await expect(page).toHaveTitle(/Charcoal chicken — Asad Al Hamra/);
    await page.screenshot({ path: testInfo.outputPath('asad-category-desktop.png'), animations: 'disabled' });
    const categorySearch = page.getByRole('searchbox', { name: 'Search the menu' });
    await categorySearch.fill('unknown ingredient');
    await expect(page.getByRole('link', { name: 'Half charcoal chicken', exact: true })).toHaveCount(0);
    await categorySearch.fill('garlic');
    await page.getByRole('link', { name: 'Half charcoal chicken', exact: true }).click();
    await expect(page).toHaveURL(/\/item\/CHICKEN\?lang=en/);
    await expect(page.getByRole('heading', { name: 'Half charcoal chicken', level: 1 })).toBeVisible();
    await expect(page).toHaveTitle(/Half charcoal chicken — Asad Al Hamra/);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/m\/DG9PP1\/item\/CHICKEN$/);
    await expect.poll(async () => {
      const { rowCount } = await db.query(
        `SELECT 1 FROM analytics_events WHERE "businessId" = $1 AND "eventType" = 'item_view' AND "targetKey" = 'CHICKEN' AND locale = 'en'`,
        [slug],
      );
      return rowCount;
    }).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: /Add to Order/ })).toBeEnabled();
    await page.screenshot({ path: testInfo.outputPath('asad-product-desktop-en.png'), animations: 'disabled' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('[data-language-switch]').click();
    await expect(page).toHaveURL(/\/item\/CHICKEN\?lang=ar/);
    await expect(page.getByRole('heading', { name: 'نصف دجاج على الفحم', level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'مشاركة الصنف' })).toBeVisible();
    await expect(page.getByText('المكونات · ثوم')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('asad-product-mobile-ar.png'), animations: 'disabled' });
    await page.getByRole('button', { name: /إضافة إلى الطلب/ }).click();
    await expect(page.getByRole('button', { name: 'إغلاق السلة' })).toBeVisible();
    await page.getByRole('button', { name: 'إغلاق السلة' }).click();
    await page.goBack();
    await expect(page).toHaveURL(/\/category\/chicken\?lang=en/);
    await page.screenshot({ path: testInfo.outputPath('asad-category-mobile-en.png'), animations: 'disabled' });
    expect((await request.get(`/m/${publicId}/category/missing`)).status()).toBe(404);
    expect((await request.get(`/m/${publicId}/item/CHICKEN?branch=missing`)).status()).toBe(404);

    await page.goto('/m/DEM001?lang=en');
    await expect(page.locator('[data-profile-root]')).toBeVisible();
    await expect(storefront).toHaveCount(0);

    await signIn(page);
    await page.goto(`/admin/businesses/${slug}/sections`);
    const workspace = page.locator('section[aria-label="المنيو"]');
    await workspace.getByText('إضافة قسم · Add category', { exact: true }).click();
    const add = workspace.locator('form').filter({ has: page.getByRole('button', { name: 'إنشاء · Create' }) });
    await add.getByLabel('الاسم بالعربية · Arabic name').fill('قسم تجريبي');
    await add.getByLabel('الاسم بالإنجليزية · English name').fill('Browser category');
    await add.getByLabel('الظهور · Visibility').selectOption('true');
    await add.getByRole('button', { name: 'إنشاء · Create' }).click();
    const categoryCard = workspace.locator('li').filter({ hasText: 'Browser category' });
    await expect(categoryCard).toBeVisible();
    await categoryCard.getByRole('button', { name: /Move up/ }).click();
    await expect(workspace.getByRole('status').filter({ hasText: 'Category order saved' })).toBeVisible();
    await expect(workspace.locator('li').first()).toContainText('Browser category');

    const chicken = workspace.locator('li').filter({ hasText: 'Charcoal chicken' });
    await chicken.getByText('نقل الأصناف · Move dishes').click();
    await chicken.getByRole('checkbox', { name: /CHICKEN/ }).check();
    await chicken.getByRole('button', { name: 'نقل · Move' }).click();
    await expect(categoryCard).toContainText('1 أصناف');

    await categoryCard.getByText('تعديل ومعاينة · Edit and preview').click();
    await categoryCard.getByLabel('ملف الغلاف · Cover file').setInputFiles('public/sabah/assets/menu/dish_broasted_cut.png');
    await categoryCard.getByRole('button', { name: 'رفع وتعيين الغلاف · Upload and assign cover' }).click();
    await expect(categoryCard.getByRole('status').filter({ hasText: 'Category cover published' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('asad-category-admin-mobile.png'), animations: 'disabled', fullPage: true });

    for (const [width, columns] of [[390, 2], [800, 3], [1440, 4]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/m/${publicId}?lang=en`);
      const directory = page.locator('.asad-tiles');
      const cover = directory.getByRole('link', { name: 'Browser category', exact: true }).locator('img');
      await cover.scrollIntoViewIfNeeded();
      await expect.poll(() => cover.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      expect(await directory.evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length)).toBe(columns);
      await page.screenshot({ path: testInfo.outputPath(`asad-category-directory-${width}.png`), animations: 'disabled' });
    }

    await page.goto(`/admin/businesses/${slug}/sections`);
    await categoryCard.getByText('تعديل ومعاينة · Edit and preview').click();
    await categoryCard.getByLabel('الظهور · Visibility').selectOption('false');
    await categoryCard.getByRole('button', { name: 'حفظ ونشر · Save and publish' }).click();
    await expect(categoryCard.getByRole('status').filter({ hasText: 'Category saved' })).toBeVisible();
    await page.goto(`/m/${publicId}?lang=en`);
    await expect(page.locator('.asad-tiles').getByRole('link', { name: 'Browser category' })).toHaveCount(0);
    await page.goto(`/admin/businesses/${slug}/sections`);
    await categoryCard.getByText('نقل الأصناف · Move dishes').click();
    await categoryCard.getByRole('checkbox', { name: /CHICKEN/ }).check();
    await categoryCard.getByRole('button', { name: 'نقل · Move' }).click();
    await expect(chicken).toContainText('1 أصناف');
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto(`/admin/businesses/${slug}/channel-pricing`);
    const estimate = page.getByRole('form', { name: 'حاسبة تسعير القنوات' });
    for (const [field, value] of Object.entries({
      priceMinor: '42', discountMinor: '2', costMinor: '10', deliveryMinor: '7',
      fixedPaymentMinor: '0', commissionRate: '21', paymentRate: '2.5', taxOnFeesRate: '15',
    })) await estimate.locator(`[name="${field}"]`).fill(value);
    await estimate.getByRole('button', { name: 'احسب وأضف للمقارنة' }).click();
    const comparison = page.getByRole('table', { name: 'مقارنة تقديرات القنوات (SAR)' });
    for (const amount of ['40', '8.4', '1', '1.41', '22.19', '12.19']) {
      await expect(comparison.getByRole('cell', { name: amount, exact: true })).toBeVisible();
    }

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

    const channelHistory = page.getByRole('table', { name: 'سجل أسعار HungerStation' });
    await expect(channelHistory.getByRole('row').filter({ hasText: '42 SAR' }).filter({ hasText: '43 SAR' })).toHaveCount(1);

    const downloadReady = page.waitForEvent('download');
    await page.getByRole('link', { name: /تنزيل كتالوج HungerStation بصيغة CSV/ }).click();
    const download = await downloadReady;
    expect(download.suggestedFilename()).toBe('asad-channel-catalogue.csv');
    const exported = await readFile(await download.path(), 'utf8');
    expect(exported).toContain('SAR,43,2,yes');
    expect(exported.split('\r\n')[0]).not.toMatch(/commission|margin|cost|payment|settlement/i);

    const excelReady = page.waitForEvent('download');
    await page.getByRole('link', { name: /تنزيل كتالوج HungerStation بصيغة XLSX/ }).click();
    const excel = await excelReady;
    expect(excel.suggestedFilename()).toBe('asad-channel-catalogue.xlsx');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(await excel.path());
    const sheet = workbook.getWorksheet('Catalogue')!;
    expect(sheet.getCell('I1').value).toBe('channel_price');
    expect(sheet.getCell('I2').value).toBe('43');
    expect(sheet.getCell('B2').value).toBe('نصف دجاج على الفحم');
    expect(JSON.stringify(sheet.getRow(1).values)).not.toMatch(/commission|margin|cost|payment|settlement/i);

    await page.getByText('تعديل جماعي لقناة HungerStation', { exact: true }).click();
    const bulk = page.locator('details').filter({ hasText: 'تعديل جماعي لقناة HungerStation' });
    await bulk.getByRole('checkbox', { name: /نصف دجاج على الفحم/ }).check();
    await bulk.getByLabel(/السعر الجديد/).fill('45');
    await bulk.locator('select[name=availability]').selectOption('unavailable');
    await bulk.getByRole('button', { name: 'حفظ التعديلات الجماعية' }).click();
    await expect(bulk.getByRole('status')).toContainText('تم حفظ التعديلات الجماعية للقناة.', { timeout: 20_000 });
    await expect(page.getByRole('row', { name: /HungerStation/ }).getByRole('cell', { name: '45', exact: true })).toBeVisible();
    await expect(channelHistory.getByRole('row').filter({ hasText: '43 SAR' }).filter({ hasText: '45 SAR' })).toHaveCount(1);

    for (const format of ['CSV', 'XLSX'] as const) {
      const downloading = page.waitForEvent('download');
      await bulk.getByRole('link', { name: `تنزيل نموذج التعديل ${format}` }).click();
      const template = await downloading;
      const path = await template.path();
      const price = format === 'CSV' ? '46' : '47';
      let bytes: Buffer;
      if (format === 'CSV') {
        bytes = Buffer.from((await readFile(path, 'utf8')).replace(/,45,no,HungerStation/, ',46,yes,HungerStation'));
      } else {
        const editing = new ExcelJS.Workbook();
        await editing.xlsx.readFile(path);
        editing.getWorksheet('Catalogue')!.getCell('C2').value = price;
        bytes = Buffer.from(await editing.xlsx.writeBuffer() as ArrayBuffer);
      }
      await bulk.getByLabel('ملف تعديل القناة').setInputFiles({
        name: template.suggestedFilename(), buffer: bytes,
        mimeType: format === 'CSV' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      await bulk.getByRole('button', { name: 'استيراد تعديلات القناة' }).click();
      await expect(bulk.getByRole('status').filter({ hasText: 'تم استيراد التعديلات للقناة.' })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('row', { name: /HungerStation/ }).getByRole('cell', { name: price, exact: true })).toBeVisible();
    }

    await page.screenshot({ path: testInfo.outputPath('asad-channel-pricing-mobile.png'), animations: 'disabled', fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: testInfo.outputPath('asad-channel-pricing-desktop.png'), animations: 'disabled', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto(`/m/${publicId}?lang=en`);
    await expect(page.locator('#chicken [data-price]')).toContainText('37');

    await page.goto(`/admin/businesses/${slug}/loyalty`);
    await page.getByRole('checkbox', { name: /Enable programme/ }).check();
    await page.getByLabel(/Spend per points step/).fill('10');
    await page.getByLabel(/Points per step/).fill('2');
    await page.getByLabel(/Reward name/).fill('Test loyalty reward');
    await page.getByLabel(/Points required/).fill('4');
    await page.getByRole('button', { name: 'Save loyalty settings' }).click();
    await expect(page.getByRole('status')).toContainText('Loyalty settings saved');

    const checkout = { items: [{ code: 'CHICKEN', quantity: 2 }] };
    const quoted = await request.post('/api/checkout/quote', {
      data: { publicId, orderType: 'takeaway', ...checkout },
    });
    expect(quoted.ok()).toBeTruthy();
    expect(await quoted.json()).toMatchObject({ ok: true, totalMinor: 7400 });
    const receipt = await request.post('/api/orders', {
      data: { publicId, orderType: 'takeaway', checkout, name: 'Loyalty browser tester', phone: '0500000123', deliveryFee: 999, items: [{ code: 'CHICKEN', qty: 2, total: 1 }] },
    });
    expect(receipt.status()).toBe(201);
    const { orderId, trackingPath } = await receipt.json();
    expect(trackingPath).toMatch(/^\/m\/DG9PP1\/track\/[a-zA-Z0-9_-]{32}$/);
    const privateStatus = await request.get(trackingPath.replace(publicId, 'DEM001'));
    expect(privateStatus.status()).toBe(404);
    const recorded = await db.query('SELECT "totalMinor" FROM customer_orders WHERE id = $1', [orderId]);
    expect(recorded.rows).toEqual([{ totalMinor: 7400 }]);

    await page.goto(`/admin/businesses/${slug}/orders`);
    const order = page.locator(`[data-order-row="${orderId}"]`);
    await expect(order).toContainText('74 SAR');
    await order.getByRole('combobox', { name: /Order status/ }).selectOption('CONFIRMED');
    await expect(order).toHaveAttribute('data-status', 'CONFIRMED');
    await page.getByRole('link', { name: 'مؤكد · Confirmed' }).click();
    await expect(order).toBeVisible();
    const orderStatus = order.getByRole('combobox', { name: /Order status/ });
    await expect(orderStatus.locator('option[value="COMPLETED"]')).toHaveCount(0);
    await orderStatus.selectOption('PREPARING');
    await expect(order).toHaveCount(0);
    await page.getByRole('link', { name: 'قيد التحضير · Preparing' }).click();
    await orderStatus.selectOption('READY');
    await expect(order).toHaveCount(0);
    await page.getByRole('link', { name: 'جاهز · Ready' }).click();
    await expect(orderStatus.locator('option[value="OUT_FOR_DELIVERY"]')).toHaveCount(0);
    await orderStatus.selectOption('COMPLETED');
    await expect(order).toHaveCount(0);
    await page.getByRole('link', { name: 'مكتمل · Completed' }).click();
    await expect(orderStatus).toBeDisabled();
    await page.goto(`${trackingPath}?lang=en`);
    await expect(page.getByRole('status')).toHaveText('Completed');
    await page.goto(`/admin/businesses/${slug}/loyalty`);
    const rewardCustomer = page.getByRole('combobox', { name: /Customer/ });
    await rewardCustomer.selectOption({ label: 'Loyalty browser tester · 14' });
    await page.getByRole('button', { name: 'Redeem reward' }).click();
    await expect(page.getByRole('status')).toContainText('Reward redeemed');
    await expect(page.getByRole('table').getByRole('row').filter({ hasText: 'Test loyalty reward' })).toContainText('-4');
    // The same points are visible privately in the menu and redeemable only once.
    await page.goto(`/admin/businesses/${slug}/loyalty`);
    const walletAccount = page.getByRole('combobox', { name: /Wallet account/ }).first();
    await walletAccount.selectOption({ label: 'Loyalty browser tester · 10 نقطة' });
    await page.getByRole('button', { name: 'إصدار رمز خاص' }).click();
    const codeMessage = page.getByRole('status').filter({ hasText: 'رمز العميل الخاص' });
    await expect(codeMessage).toBeVisible();
    const code = (await codeMessage.innerText()).match(/[A-Za-z0-9_-]{32}$/)?.[0];
    expect(code).toBeTruthy();
    await page.goto(`/m/${publicId}?lang=en`);
    const wallet = page.locator('[data-noriva-loyalty]');
    await wallet.getByRole('button', { name: 'My wallet & rewards' }).click();
    await wallet.getByLabel('Private access code from restaurant').fill(code!);
    await wallet.getByRole('button', { name: 'View my balance' }).click();
    await expect(wallet.locator('.loyalty-balance strong')).toHaveText('10');
    await page.screenshot({ path: testInfo.outputPath('loyalty-wallet-390.png'), animations: 'disabled' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: testInfo.outputPath('loyalty-wallet-1440.png'), animations: 'disabled' });
    page.once('dialog', dialog => dialog.accept());
    await wallet.getByRole('button', { name: 'Redeem', exact: true }).click();
    await expect(wallet.locator('.loyalty-balance strong')).toHaveText('6');
    await expect(wallet.locator('.loyalty-entry code')).toHaveCount(1);
    const claim = await wallet.locator('.loyalty-entry code').innerText();
    await page.goto(`/admin/businesses/${slug}/loyalty`);
    await page.getByLabel('رمز الاستبدال من العميل').fill(claim);
    await page.getByRole('button', { name: 'تأكيد التسليم' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Test loyalty reward' })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });



    await page.goto(`/admin/businesses/${slug}/design`);
    const homepage = page.getByRole('region', { name: /Homepage/ });
    const directory = homepage.getByRole('checkbox', { name: /Category directory/ });
    await expect(directory).toBeChecked();
    await page.screenshot({ path: testInfo.outputPath('asad-admin-homepage-settings.png'), animations: 'disabled' });
    await directory.uncheck();
    await homepage.getByRole('checkbox', { name: /New items section/ }).uncheck();
    await homepage.getByRole('checkbox', { name: /Catering section/ }).uncheck();
    await homepage.getByRole('button', { name: 'Save homepage settings' }).click();
    await expect(homepage.getByRole('status')).toContainText('Homepage settings saved');
    await page.reload();
    await expect(directory).not.toBeChecked();
    await page.goto(`/m/${publicId}?lang=en`);
    await expect(storefront.locator('.asad-tiles')).toHaveCount(0);
    await expect(storefront.locator('#smart-recent')).toHaveCount(0);
    await expect(storefront.getByRole('heading', { name: 'Corporate catering & gatherings' })).toHaveCount(0);
    await expect(page.locator('#chicken [data-price]')).toContainText('37');

    await db.query(
      `INSERT INTO branches (id, "businessId", key, "nameAr", "nameEn", "updatedAt")
        VALUES ('asad-e2e-branch', $1, 'e2e', 'فرع الاختبار', 'Test branch', now())`, [slug],
    );
    await db.query(
      `INSERT INTO branch_item_overrides (id, "branchId", "itemId", availability, "updatedAt")
        VALUES ('asad-e2e-hidden', 'asad-e2e-branch', 'asad-e2e-item', 'HIDDEN', now())`,
    );
    expect((await request.get(`/m/${publicId}/item/CHICKEN?branch=e2e`)).status()).toBe(404);
    expect((await request.get(`/m/${publicId}/category/chicken?branch=e2e`)).status()).toBe(404);
    expect((await request.get(`/m/${publicId}/item/CHICKEN?menu=main`)).status()).toBe(200);
    const branchSelect = page.getByRole('combobox', { name: 'Branch', exact: true });
    await page.reload();
    await branchSelect.selectOption({ label: 'Test branch' });
    await expect(page).toHaveURL(/\/b\/e2e\?lang=en/);
    await expect(branchSelect).toHaveValue('e2e');
    await expect(page.getByRole('link', { name: 'Half charcoal chicken', exact: true })).toHaveCount(0);
    await branchSelect.selectOption({ label: 'General menu' });
    await expect(page).toHaveURL(new RegExp(`/m/${publicId}\\?lang=en`));
    await expect(page.locator('#chicken [data-price]')).toContainText('37');

    await db.query(
      `INSERT INTO menu_items (id, "businessId", "categoryId", "itemCode", "nameAr", "nameEn", "priceMinor", "updatedAt")
        VALUES ('asad-e2e-quarter', $1, 'asad-e2e-chicken', 'QUARTER', 'ربع دجاج', 'Quarter chicken', 2100, now())`,
      [slug],
    );
    await page.goto(`/m/${publicId}/category/chicken?lang=en`);
    const sorter = page.getByRole('combobox', { name: 'Sort dishes' });
    await sorter.selectOption({ label: 'Lowest price' });
    await expect(page.locator('#chicken [data-item]').first()).toHaveAttribute('data-item', 'QUARTER');
    await sorter.selectOption({ label: 'Highest price' });
    await expect(page.locator('#chicken [data-item]').first()).toHaveAttribute('data-item', 'CHICKEN');

    await page.goto(`/admin/businesses/${slug}/design`);
    await homepage.getByRole('checkbox', { name: /Branch selection/ }).uncheck();
    await homepage.getByRole('button', { name: 'Save homepage settings' }).click();
    await expect(homepage.getByRole('status')).toContainText('Homepage settings saved');
    await page.goto(`/m/${publicId}?lang=en`);
    await expect(branchSelect).toHaveCount(0);

    await db.query(
      `INSERT INTO menu_items (id, "businessId", "categoryId", "itemCode", "nameAr", availability, tags, "updatedAt")
        VALUES ('asad-e2e-draft', $1, 'asad-e2e-chicken', 'PRIVATE-DRAFT', 'صنف مخفي', 'HIDDEN', ARRAY['new'], now())`,
      [slug],
    );
    expect((await request.get(`/m/${publicId}/item/PRIVATE-DRAFT`)).status()).toBe(404);
    await page.goto(`/m/${publicId}/category/chicken?lang=ar`);
    await expect(page.getByRole('combobox', { name: 'ترتيب الأصناف' })).toBeEnabled();
    const arabicSearch = page.getByRole('searchbox', { name: 'ابحث في المنيو' });
    await arabicSearch.fill('ثُوم');
    await expect(page.locator('#chicken [data-item]')).toHaveCount(1);
    await expect(page.locator('#chicken [data-item]')).toHaveAttribute('data-item', 'CHICKEN');
    await arabicSearch.fill('صنف مخفي');
    await expect(page.locator('#chicken [data-item]')).toHaveCount(0);

    await db.query(
      `UPDATE brand_themes SET "menuPage" = '#101820', "menuPrice" = '#ccffaa' WHERE "businessId" = $1`,
      [slug],
    );
    await page.reload();
    await expect(storefront).toHaveAttribute('data-menu-tone', 'dark');
    await expect(storefront).toHaveCSS('background-color', 'rgb(16, 24, 32)');
    await expect(page.locator('#chicken [data-item="CHICKEN"] [data-price]')).toHaveCSS('color', 'rgb(204, 255, 170)');
    await page.goto(`/m/${publicId}?lang=en`);
    await page.locator('[data-category-rail]').getByRole('link', { name: 'Charcoal chicken', exact: true }).click();
    await expect(page).toHaveURL(/\/category\/chicken\?lang=en/);
  });
});
