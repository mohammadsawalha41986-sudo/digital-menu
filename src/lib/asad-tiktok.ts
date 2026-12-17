/** Asad-only browser integration. No Events API, user matching, or purchase events. */
export const ASAD_TIKTOK_PUBLIC_ID = 'DG9PP1';
export const ASAD_TIKTOK_PIXEL_ID = 'DCHGJ8BC77U0R1DMSIE0';
const SDK = 'https://analytics.tiktok.com/i18n/pixel/events.js';
const methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once',
  'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent',
  'revokeConsent', 'grantConsent'] as const;
type Method = typeof methods[number];
type PixelQueue = unknown[][] & Record<Method, (...args: unknown[]) => void> & {
  methods: readonly Method[];
  setAndDefer: (target: unknown[][], method: Method) => void;
  instance: (id: string) => unknown[][];
  load: (id: string, options?: Record<string, unknown>) => void;
  _i?: Record<string, unknown[][] & { _u?: string }>;
  _t?: Record<string, number>;
  _o?: Record<string, Record<string, unknown>>;
};
type Controller = { activate: () => boolean; contact: () => void; revoke: () => void };
type PixelWindow = Window & { __norivaAsadTikTok?: Controller; TiktokAnalyticsObject?: string; ttq?: PixelQueue };

export function isAsadTikTokPage(url: URL): boolean {
  if (url.origin !== 'https://menu.norivaglobal.com') return false;
  if (!/^\/m\/DG9PP1(?:\/(?:item|category)\/[A-Za-z0-9_-]+)?\/?$/.test(url.pathname)) return false;
  const allowed = /^(lang|branch|menu|utm_source|utm_medium|utm_campaign|utm_content|utm_term|utm_id|ttclid)$/;
  for (const [key, value] of url.searchParams) {
    if (key === 'tt_test_id') {
      if (!new RegExp(`^${ASAD_TIKTOK_PIXEL_ID}_[0-9]{10,13}/** Asad-only browser integration. No Events API, user matching, or purchase events. */
export const ASAD_TIKTOK_PUBLIC_ID = 'DG9PP1';
export const ASAD_TIKTOK_PIXEL_ID = 'DCHGJ8BC77U0R1DMSIE0';
const SDK = 'https://analytics.tiktok.com/i18n/pixel/events.js';
const methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once',
  'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent',
  'revokeConsent', 'grantConsent'] as const;
type Method = typeof methods[number];
type PixelQueue = unknown[][] & Record<Method, (...args: unknown[]) => void> & {
  methods: readonly Method[];
  setAndDefer: (target: unknown[][], method: Method) => void;
  instance: (id: string) => unknown[][];
  load: (id: string, options?: Record<string, unknown>) => void;
  _i?: Record<string, unknown[][] & { _u?: string }>;
  _t?: Record<string, number>;
  _o?: Record<string, Record<string, unknown>>;
};
type Controller = { activate: () => boolean; contact: () => void; revoke: () => void };
type PixelWindow = Window & { __norivaAsadTikTok?: Controller; TiktokAnalyticsObject?: string; ttq?: PixelQueue };

export function isAsadTikTokPage(url: URL): boolean {
  if (url.origin !== 'https://menu.norivaglobal.com') return false;
  if (!/^\/m\/DG9PP1(?:\/(?:item|category)\/[A-Za-z0-9_-]+)?\/?$/.test(url.pathname)) return false;
  const allowed = /^(lang|branch|menu|utm_source|utm_medium|utm_campaign|utm_content|utm_term|utm_id|ttclid)$/;
  for (const [key, value] of url.searchParams) {
).test(value)) return false;
      continue;
    }
    if (!allowed.test(key) || !/^[A-Za-z0-9._~-]{1,256}$/.test(value)) return false;
  }
  return !url.hash || /^#[A-Za-z][A-Za-z0-9_-]{0,64}$/.test(url.hash);
}

/** Use the official SDK's deferred queue before injecting its script. */
function install(win: PixelWindow, doc: Document): PixelQueue {
  const queue = [] as unknown as PixelQueue;
  win.TiktokAnalyticsObject = 'ttq';
  win.ttq = queue;
  queue.methods = methods;
  queue.setAndDefer = (target, method) => {
    Object.assign(target, { [method]: (...args: unknown[]) => target.push([method, ...args]) });
  };
  for (const method of methods) queue.setAndDefer(queue, method);
  queue.instance = (id) => {
    const instance = queue._i?.[id] ?? [];
    for (const method of methods) queue.setAndDefer(instance, method);
    return instance;
  };
  queue.load = (id, options = {}) => {
    queue._i ??= {};
    queue._i[id] = Object.assign([], { _u: SDK });
    queue._t ??= {};
    queue._t[id] = Date.now();
    queue._o ??= {};
    queue._o[id] = options;
    const script = doc.createElement('script');
    script.id = 'noriva-asad-tiktok-pixel';
    script.type = 'text/javascript';
    script.async = true;
    script.src = SDK + '?sdkid=' + encodeURIComponent(id) + '&lib=ttq';
    doc.head.appendChild(script);
  };
  return queue;
}

/** Caller must pass both the analytics and explicit TikTok consent decisions. */
export function activateAsadTikTok(
  browser: Window, doc: Document, publicId: string, pixelId: string,
  analyticsConsent: boolean, adsConsent: boolean,
): Controller | null {
  if (!analyticsConsent || !adsConsent || publicId !== ASAD_TIKTOK_PUBLIC_ID ||
      pixelId !== ASAD_TIKTOK_PIXEL_ID || !isAsadTikTokPage(new URL(browser.location.href)) ||
      browser.navigator.doNotTrack === '1') return null;
  const win = browser as PixelWindow;
  if (win.__norivaAsadTikTok) {
    return win.__norivaAsadTikTok.activate() ? win.__norivaAsadTikTok : null;
  }
  // Never attach our event stream to a pre-existing (possibly different brand) SDK.
  if (win.ttq) return null;
  const queue = install(win, doc);
  let active = false;
  let lastPage = '';
  const onPublicPage = () => isAsadTikTokPage(new URL(win.location.href)) && win.navigator.doNotTrack !== '1';
  const controller: Controller = {
    activate() {
      if (!onPublicPage()) return false;
      if (!active) {
        queue.disableCookie();
        queue.grantConsent();
        active = true;
      }
      const path = win.location.pathname;
      if (lastPage !== path) {
        lastPage = path;
        queue.page();
        if (/\/item\//.test(path)) queue.track('ViewContent');
      }
      return true;
    },
    contact() {
      if (active && onPublicPage()) queue.track('Contact');
    },
    revoke() {
      if (!active) return;
      active = false;
      queue.revokeConsent();
      queue.disableCookie();
    },
  };
  win.__norivaAsadTikTok = controller;
  // Set the queue's conservative consent/cookie commands before downloading SDK.
  queue.holdConsent();
  queue.disableCookie();
  queue.load(pixelId);
  controller.activate();
  return controller;
}

