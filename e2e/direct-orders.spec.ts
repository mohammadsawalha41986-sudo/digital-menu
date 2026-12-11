import { Client } from 'pg';
import { expect, test } from '@playwright/test';
import { ORDER_STATUS_LABELS } from '../src/lib/order-status';
import { signIn } from './support/admin';

test('places a direct delivery without leaving the menu, then fulfills it at the branch', async ({ browser, page }) => {
  test.setTimeout(120_000);
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const fixture = 'direct-browser-' + Date.now();
  const phone = `05${String(Date.now()).slice(-8)}`;
  const { rows: [business] } = await db.query('SELECT id FROM businesses WHERE "publicId" = $1', ['DEM001']);
  const { rows: [branch] } = await db.query(
    `INSERT INTO branches (id, "businessId", key, "nameAr", "deliveryOverride", "directOrderPolicy", "updatedAt")
     VALUES ($1, $2, $1, $3, $4, $5, now()) RETURNING id`,
    [fixture, business.id, 'فرع الطلب المباشر',
      { origin: { lat: 24.7136, lng: 46.6753 }, zones: [{ maxKm: 5, feeMinor: 500, nameAr: 'وسط المدينة', nameEn: 'City centre' }] },
      { enabled: true, deliveryEnabled: true, minimumMinor: 1, freeFromMinor: 1, etaMinutes: 25, includedTaxBps: 1500, paymentMethods: ['CASH'] }],
  );
  const customer = await browser.newContext();
  try {
    const menu = await customer.newPage();
    await menu.addInitScript(() => { window.open = () => { throw new Error('Direct orders must stay in the menu'); }; });
    await menu.goto(`/m/DEM001/b/${fixture}?lang=en`);
    const card = menu.locator('#menu-items-container [data-item]').first();
    await card.scrollIntoViewIfNeeded();
    await card.getByRole('button').last().click();
    await menu.getByRole('button', { name: /Add to Order/ }).click();
    await menu.getByRole('button', { name: 'Delivery', exact: true }).click();
    await menu.getByLabel('Name', { exact: true }).fill('Direct checkout customer');
    await menu.getByLabel('Phone number', { exact: true }).fill(phone);
    await menu.getByLabel('Address', { exact: true }).fill('Test district, Main Street');
    await menu.getByLabel('Map link or coordinates').fill('24.713600,46.675300');
    await expect(menu.getByRole('button', { name: 'Send Order via WhatsApp' })).toHaveCount(0);
    await menu.getByRole('button', { name: 'Review order and prices' }).click();
    await expect(menu.getByText('Final total', { exact: true })).toBeVisible();
    await expect(menu.getByText('Included tax', { exact: true })).toBeVisible();
    await menu.getByRole('button', { name: 'Confirm order' }).click();
    const track = menu.getByRole('link', { name: 'Track your order' });
    await expect(track).toBeVisible();

    await signIn(page);
    await page.goto(`/admin/locations/${business.id}/${branch.id}/orders`);
    const order = page.locator('article').filter({ hasText: 'Direct checkout customer' });
    for (const status of ['CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED'] as const) {
      await order.getByLabel('الحالة التالية · Next status').selectOption(status);
      await order.getByRole('button', { name: /Update status/ }).click();
      await expect(order.locator('p').filter({ hasText: ORDER_STATUS_LABELS[status] })).toBeVisible();
    }
    await order.getByRole('link', { name: /Order details and print/ }).click();
    await expect(page.getByRole('heading', { name: /Order receipt/ })).toBeVisible();
    await expect(page.getByText('Test district, Main Street')).toBeVisible();
    await track.click();
    await expect(menu.getByRole('status')).toHaveText('Completed');
  } finally {
    await customer.close();
    // The fixture runs only on an isolated Playwright database.
    await db.query('DELETE FROM customer_orders WHERE "businessId" = $1 AND "branchKey" = $2', [business.id, fixture]);
    await db.query('DELETE FROM branches WHERE id = $1', [branch.id]);
    await db.query('DELETE FROM customers WHERE "businessId" = $1 AND phone = $2 AND NOT EXISTS (SELECT 1 FROM customer_orders WHERE "customerId" = customers.id)', [business.id, `+966${phone.slice(1)}`]);
    await db.end();
  }
});
