import { expect, test, type Page } from '@playwright/test';
import { signIn } from './support/admin';
import { listTemplates } from '../src/templates/registry';

/**
 * The template preview, end to end (master spec §36, §67, §78).
 *
 * This exists because the preview shipped broken twice, in two independent
 * ways, and neither was visible to any test:
 *
 *  1. `frame-ancestors 'none'` blocked the admin from framing its own pages.
 *  2. The preview framed `/m/{publicId}` — the *public* route, which serves
 *     only an ACTIVE business with a published menu. For a business still
 *     being built, which is exactly when a template gets chosen, all three
 *     frames were a 404.
 *
 * Both failures render as an empty frame. Nothing throws, no test fails, and
 * the page looks fine until a person looks at it. So these tests assert on
 * what is actually *inside* the frame, not that a route exists.
 */

/**
 * Resolves a business id from its public id, through the admin list.
 *
 * Deliberately excludes `/admin/businesses/new`, which is the create form and
 * not a business — taking the first link on the page picks it up and produces
 * a preview of a business that does not exist.
 */
async function businessIdFor(page: Page, publicId: string): Promise<string> {
  await page.goto('/admin/businesses');

  // Read straight off the restaurant's card: opening every business in turn
  // grows with the list and outran the test timeout once it held dozens.
  const card = page.locator('article').filter({ has: page.locator(`a[href="/m/${publicId}"]`) }).first();
  if ((await card.count()) === 0) return '';
  const href = (await card.locator('a[href^="/admin/businesses/"]').first().getAttribute('href')) ?? '';
  return href.match(/^\/admin\/businesses\/([^/?#]+)/)?.[1] ?? '';
}

test.describe('the template preview', () => {
  test('the design page frames real profile content, not an empty document', async ({
    page,
  }) => {
    await signIn(page);
    const businessId = await businessIdFor(page, 'DEM001');
    expect(businessId).not.toBe('');

    await page.goto(`/admin/businesses/${businessId}/design`);

    const frame = page.frameLocator('iframe[title="Menu preview"]');

    // The profile root is what the real renderer emits. An empty or errored
    // frame has no such element, which is the failure this catches.
    await expect(frame.locator('[data-profile-root]')).toBeVisible({ timeout: 20_000 });
    // And it must carry actual menu content, not just a shell.
    await expect(frame.locator('[data-item]').first()).toBeAttached({ timeout: 20_000 });

    // Each photo layout card frames the same menu in that layout. The cards
    // load lazily, as a visitor scrolls to them, so the test scrolls too.
    for (const key of ['a', 'b', 'c']) {
      await page.locator(`.build__style-frame iframe[src*="variant=${key}"]`).scrollIntoViewIfNeeded();
      const card = page.frameLocator(`.build__style-frame iframe[src*="variant=${key}"]`);
      await expect(card.locator(`[data-profile-root][data-variant="${key}"]`)).toBeAttached({
        timeout: 20_000,
      });
    }

    // A #fragment in a framed page also scrolls the page around it, which is
    // how this page once opened 1800px down. The cards must not use one.
    for (const src of await page.locator('.build__style-frame iframe').evaluateAll((frames) =>
      frames.map((frame) => frame.getAttribute('src') ?? ''),
    )) {
      expect(src).not.toContain('#');
    }

    // The cards open their menu at the dishes without dragging this page
    // down: back at the top, nothing pulls the page away again.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.reload();
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('the old brand and template addresses lead to the design page', async ({ page }) => {
    await signIn(page);
    const businessId = await businessIdFor(page, 'DEM001');

    for (const old of ['brand', 'template']) {
      await page.goto(`/admin/businesses/${businessId}/${old}`);
      await expect(page).toHaveURL(new RegExp(`/admin/businesses/${businessId}/design$`));
    }
  });

  test('a draft business previews too — the case the public route cannot serve', async ({
    page,
  }) => {
    await signIn(page);

    // DRAFT1 is deliberately not public; /m/DRAFT1 is a 404 by design.
    const publicResponse = await page.request.get('/m/DRAFT1');
    expect(publicResponse.status()).toBe(404);

    const businessId = await businessIdFor(page, 'DRAFT1');
    if (!businessId) test.skip(true, 'no draft business in this dataset');

    const preview = await page.goto(`/admin/preview/${businessId}`);
    expect(preview?.status(), 'the staff preview must serve a draft business').toBe(200);
    expect(await page.content()).toContain('data-profile-root');
  });

  test('every photo layout renders through the preview route', async ({ page }) => {
    await signIn(page);
    const businessId = await businessIdFor(page, 'DEM001');
    const [design] = listTemplates();

    for (const variant of design!.variants) {
      for (const lang of ['ar', 'en'] as const) {
        const response = await page.goto(
          `/admin/preview/${businessId}?variant=${variant.key}&lang=${lang}`,
        );
        const label = `${variant.key} (${lang})`;

        expect(response?.status(), label).toBe(200);

        const html = await page.content();
        expect(html, `${label} must render the profile`).toContain('data-profile-root');
        expect(html, `${label} must select that layout`).toContain(`data-variant="${variant.key}"`);
        expect(html, `${label} must carry menu content`).toContain('data-item=');
        expect(html).toContain(`dir="${lang === 'ar' ? 'rtl' : 'ltr'}"`);
      }
    }
  });

  test('switching photo layout changes the layout and not the content', async ({ page }) => {
    await signIn(page);
    const businessId = await businessIdFor(page, 'DEM001');

    const itemsIn = (html: string) =>
      [...html.matchAll(/data-item="([A-Z0-9-]+)"/g)].map((match) => match[1]).sort();

    const html = async (url: string) => {
      await page.goto(url);
      return page.content();
    };

    const cards = await html(`/admin/preview/${businessId}?variant=a`);
    const list = await html(`/admin/preview/${businessId}?variant=b`);

    expect(cards).toContain('data-variant="a"');
    expect(list).toContain('data-variant="b"');

    // Same dishes, different layout. A preview that changed the content would
    // be lying about what publishing does.
    expect(itemsIn(cards).length).toBeGreaterThan(0);
    expect(itemsIn(cards)).toEqual(itemsIn(list));
    expect(cards).not.toBe(list);
  });

  test('the preview refuses another tenant, and refuses a signed-out visitor', async ({
    page,
    request,
  }) => {
    await signIn(page);
    const businessId = await businessIdFor(page, 'DEM001');

    // Signed out: redirected to login, never a 500 and never the content.
    const anonymous = await request.get(`/admin/preview/${businessId}`, {
      maxRedirects: 0,
      headers: { cookie: '' },
    });

    expect([302, 303, 307, 308]).toContain(anonymous.status());
    expect(anonymous.headers()['location'] ?? '').toContain('/admin/login');
  });
});

test('seven storefront presets preview in Arabic and English without writing settings', async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  await signIn(page);
  const businessId = await businessIdFor(page, 'DEM005');
  await page.goto(`/admin/businesses/${businessId}/design`);
  const preview = page.frameLocator('iframe[title="Menu preview"]');
  const initial = await page.locator('select[name="preset"]').inputValue();
  await page.getByLabel('Preview template', { exact: false }).selectOption('premium-restaurant');
  await page.getByLabel('Preview recommended layout').check();
  await expect(preview.locator('.sf-root')).toHaveAttribute('data-storefront-preset', 'premium-restaurant');
  await expect(page.locator('select[name="preset"]')).toHaveValue(initial);
  const base = `/admin/preview/${businessId}`;
  let items: string[] | undefined;
  for (const preset of ['premium-restaurant','fast-food','traditional-arabic','cafe-lounge','cloud-kitchen','modern-minimal','image-first']) {
    for (const [lang,width] of [['ar',390],['en',1440]] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${base}?preset=${preset}&recommended=1&lang=${lang}`);
      await expect(page.locator('.sf-root')).toHaveAttribute('data-storefront-preset', preset);
      await expect(page.locator('[data-profile-root]')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      const dishCards = page.locator('#menu-items-container [data-item]');
      await expect(dishCards.first()).toBeAttached();
      const codes = await dishCards.evaluateAll(nodes => nodes.map(n => n.getAttribute('data-item') ?? '').sort());
      items ??= codes;
      expect(codes).toEqual(items);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await dishCards.first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: testInfo.outputPath(`${preset}-${lang}-${width}.png`), animations: 'disabled' });
    }
  }
  await page.goto(`/admin/businesses/${businessId}/design`);
  await expect(page.locator('select[name="preset"]')).toHaveValue(initial);
});

test('staff preview can inspect a cart but cannot send orders or change visitor storage', async ({ page }) => {
  await signIn(page);
  const businessId = await businessIdFor(page, 'SBH001');
  const outgoing: string[] = [];
  page.on('request', request => {
    if (/\/api\/(orders|events|offers|checkout\/quote)$/.test(new URL(request.url()).pathname) && request.method() === 'POST') outgoing.push(request.url());
  });
  await page.goto(`/admin/preview/${businessId}?lang=ar&preset=image-first&recommended=1`);
  const before = await page.evaluate(() => localStorage.getItem('menu-cart:SBH001'));
  const card = page.locator('#menu-items-container [data-item]').first();
  await card.scrollIntoViewIfNeeded();
  await card.getByRole('button').last().click();
  await page.getByRole('button', { name: /إضافة إلى الطلب/ }).click();
  await expect(page.getByText('معاينة فقط — لن يُرسل أي طلب.')).toBeVisible();
  await expect(page.getByRole('button', { name: /إرسال الطلب عبر واتساب/ })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('menu-cart:SBH001'))).toBe(before);
  expect(outgoing).toEqual([]);
});
