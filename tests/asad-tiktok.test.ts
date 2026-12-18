import { describe, expect, it } from 'vitest';
import { activateAsadTikTok, ASAD_TIKTOK_PIXEL_ID, ASAD_TIKTOK_PUBLIC_ID, isAsadTikTokPage } from '@/lib/asad-tiktok';

function fixture(path = '/m/DG9PP1') {
  const scripts: Array<{ id: string; src: string }> = [];
  const url = new URL('https://menu.norivaglobal.com' + path);
  const win = { location: url, navigator: { doNotTrack: '0' } };
  const doc = {
    createElement: () => ({}),
    head: { appendChild: (script: { id: string; src: string }) => scripts.push(script) },
  };
  return {
    win, scripts,
    activate: (analytics = true, ads = true, publicId = ASAD_TIKTOK_PUBLIC_ID, pixelId = ASAD_TIKTOK_PIXEL_ID) =>
      activateAsadTikTok(win as unknown as Window, doc as unknown as Document, publicId, pixelId, analytics, ads),
    events: () => (win as typeof win & { ttq?: unknown[][] }).ttq?.map((event) => [...event]) ?? [],
  };
}

describe('Asad TikTok advertising pixel', () => {
  it('does not load without both explicit decisions', () => {
    const f = fixture();
    expect(f.activate(true, false)).toBeNull();
    expect(f.activate(false, true)).toBeNull();
    expect(f.scripts).toHaveLength(0);
    expect(f.events()).toEqual([]);
  });
  it('does not load for other brands, mismatched data source, or private routes', () => {
    const f = fixture();
    expect(f.activate(true, true, 'SBH001')).toBeNull();
    expect(f.activate(true, true, ASAD_TIKTOK_PUBLIC_ID, 'OTHERPIXEL')).toBeNull();
    expect(f.scripts).toHaveLength(0);
    for (const path of ['/m/SBH001', '/m/DG9PP1/order/secret', '/m/DG9PP1?phone=966500000000']) {
      const other = fixture(path);
      expect(other.activate()).toBeNull();
      expect(other.scripts).toHaveLength(0);
    }
    expect(isAsadTikTokPage(new URL('https://other.example/m/DG9PP1'))).toBe(false);
  });
  it('accepts only the official test ID for the configured Asad pixel', () => {
    const f = fixture('/m/DG9PP1?tt_test_id=DCHGJ8BC77U0R1DMSIE0_1797515517');
    expect(f.activate()).not.toBeNull();
    expect(fixture('/m/DG9PP1?tt_test_id=OTHER_1797515517').activate()).toBeNull();
  });
  it('honors Do Not Track', () => {
    const f = fixture();
    f.win.navigator.doNotTrack = '1';
    expect(f.activate()).toBeNull();
    expect(f.scripts).toHaveLength(0);
  });
  it('initializes the SDK queue before download and sends only one PageView per path', () => {
    const f = fixture('/m/DG9PP1?utm_source=tiktok&lang=ar');
    expect(f.activate()).not.toBeNull();
    expect(f.activate()).not.toBeNull();
    expect(f.scripts).toEqual([{ id: 'noriva-asad-tiktok-pixel', src: 'https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=DCHGJ8BC77U0R1DMSIE0&lib=ttq', type: 'text/javascript', async: true }]);
    expect(f.events().filter((e) => e[0] === 'page')).toEqual([['page']]);
    expect(f.events()).toContainEqual(['holdConsent']);
    expect(f.events()).toContainEqual(['grantConsent']);
    expect(f.events()).toContainEqual(['disableCookie']);
  });
  it('sends product views and contacts without order values or customer attributes', () => {
    const f = fixture('/m/DG9PP1/item/BEVERAGES-AO1H1L?lang=en');
    const p = f.activate();
    p?.contact();
    expect(f.events().filter((e) => e[0] === 'track')).toEqual([
      ['track', 'ViewContent', { content_type: 'product', content_ids: ['BEVERAGES-AO1H1L'], contents: [{ content_id: 'BEVERAGES-AO1H1L', content_type: 'product' }] }],
      ['track', 'Contact'],
    ]);
    p?.revoke();
    p?.contact();
    expect(f.events().filter((e) => e[0] === 'track')).toHaveLength(2);
    expect(f.events()).toContainEqual(['revokeConsent']);
  });
  it('stops explicit events on route change outside Asad, even before component cleanup', () => {
    const f = fixture();
    const p = f.activate();
    f.win.location.pathname = '/m/SBH001';
    p?.contact();
    expect(f.events().filter((e) => e[0] === 'track')).toEqual([]);
  });
  it('does not override an existing unknown SDK', () => {
    const f = fixture();
    Object.assign(f.win, { ttq: [] });
    expect(f.activate()).toBeNull();
    expect(f.scripts).toHaveLength(0);
  });
});

