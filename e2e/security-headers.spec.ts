import { expect, test } from '@playwright/test';

/**
 * Security response headers, and the one place they must *not* be absolute.
 *
 * The admin frames the real public profile in four places — the Menu Studio's
 * live preview, the template picker, and the guided builder's style step and
 * preview pane. `frame-ancestors 'none'` blocks same-origin framing too, which
 * empties every one of those panes while each page still looks fine on its
 * own. That shipped once; this is the test that stops it shipping again.
 */

test('the public profile carries the security headers', async ({ request }) => {
  const response = await request.get('/m/DEM001');
  const headers = response.headers();

  expect(headers['content-security-policy']).toBeTruthy();
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
});

test('framing is restricted to this origin, not forbidden outright', async ({ request }) => {
  const response = await request.get('/m/DEM001');
  const headers = response.headers();

  expect(headers['x-frame-options']?.toUpperCase()).toBe('SAMEORIGIN');
  expect(headers['content-security-policy']).toContain("frame-ancestors 'self'");
  expect(headers['content-security-policy']).not.toContain("frame-ancestors 'none'");
});

test('the public menu CSP permits only explicitly allowed mapping and tracking sources', async ({ request }) => {
  const csp = (await request.get('/m/DEM001')).headers()['content-security-policy'] ?? '';
  const policy = new Map(csp.split(';').map(directive => {
    const [name = '', ...sources] = directive.trim().split(/\s+/);
    return [name, sources] as const;
  }));
  // Assert each directive independently so extra sources (including arbitrary
  // wildcards or unrestricted schemes) cannot slip into the marketing exception.
  const expected: Record<string, string[]> = {
    'default-src': ["'self'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'object-src': ["'none'"],
    'frame-ancestors': ["'self'"],
    'frame-src': ["'self'", 'https://maps.google.com', 'https://www.google.com', 'https://www.googletagmanager.com'],
    'script-src': ["'self'", "'unsafe-inline'", 'https://tracker.metricool.com', 'https://www.googletagmanager.com', 'https://www.google-analytics.com', 'https://connect.facebook.net', 'https://analytics.tiktok.com', 'https://sc-static.net', 'https://www.clarity.ms', 'https://scripts.clarity.ms'],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https://tracker.metricool.com', 'https://www.google-analytics.com', 'https://www.googletagmanager.com', 'https://www.googleadservices.com', 'https://googleads.g.doubleclick.net', 'https://www.facebook.com', 'https://analytics.tiktok.com', 'https://tr.snapchat.com', 'https://c.clarity.ms'],
    'font-src': ["'self'", 'data:'],
    'connect-src': ["'self'", 'https://tracker.metricool.com', 'https://www.google-analytics.com', 'https://region1.google-analytics.com', 'https://analytics.google.com', 'https://www.googletagmanager.com', 'https://www.googleadservices.com', 'https://googleads.g.doubleclick.net', 'https://www.facebook.com', 'https://connect.facebook.net', 'https://analytics.tiktok.com', 'https://tr.snapchat.com', 'https://www.clarity.ms', 'https://*.clarity.ms'],
    'manifest-src': ["'self'"],
    'upgrade-insecure-requests': [],
  };
  expect([...policy.keys()].sort()).toEqual(Object.keys(expected).sort());
  for (const [directive, sources] of Object.entries(expected)) {
    expect(policy.get(directive)?.slice().sort(), directive).toEqual(sources.slice().sort());
  }

  // The exception is scoped to public menus; admin should never gain the
  // tracking script, image or connection origins.
  const admin = (await request.get('/admin/login')).headers()['content-security-policy'] ?? '';
  expect(admin).toContain("script-src 'self' 'unsafe-inline';");
  expect(admin).toContain("connect-src 'self';");
  expect(admin).not.toMatch(/https:\/\/(tracker\.metricool\.com|www\.googletagmanager\.com|www\.google-analytics\.com|connect\.facebook\.net|analytics\.tiktok\.com|www\.clarity\.ms)/);
});

test('a public profile actually renders inside a same-origin frame', async ({ page }) => {
  // The end the headers exist to serve: the studio preview is this, in a page.
  // Framed from a same-origin admin page, exactly as the studio does it.
  await page.goto('/admin/login');
  await page.evaluate(() => {
    const frame = document.createElement('iframe');
    frame.title = 'probe';
    frame.src = '/m/DEM001?lang=ar';
    frame.width = '390';
    frame.height = '600';
    document.body.append(frame);
  });

  const framed = page.frameLocator('iframe[title="probe"]');
  await expect(framed.locator('[data-profile-root]')).toBeVisible({ timeout: 15_000 });
});
