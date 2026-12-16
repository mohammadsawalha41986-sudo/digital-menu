'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { PublicMarketingTracker } from '@/lib/marketing-integrations';
import type { Locale } from '@/i18n/config';

type ConsentState = 'pending' | 'granted' | 'denied';

declare global {
  interface Window {
    beTracker?: { t: (opts: { hash: string }) => void };
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
    ttq?: { load?: (id: string) => void; page?: () => void };
    snaptr?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
    __norivaLoadedTrackers?: Record<string, boolean>;
  }
}

function consentStorageKey(publicId: string): string {
  return `noriva_tracking_consent_${publicId}`;
}

function isDntActive(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { msDoNotTrack?: string };
  const win = window as Window & { doNotTrack?: string };
  return navigator.doNotTrack === '1' || nav.msDoNotTrack === '1' || win.doNotTrack === '1';
}

function appendExternalScript(
  id: string,
  src: string,
  onLoad?: () => void,
): HTMLScriptElement {
  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing) {
    if (onLoad) onLoad();
    return existing;
  }
  const script = document.createElement('script');
  script.id = id;
  script.type = 'text/javascript';
  script.async = true;
  script.src = src;
  if (onLoad) {
    script.onload = onLoad;
    const legacy = script as HTMLScriptElement & { onreadystatechange?: (() => void) | null };
    legacy.onreadystatechange = onLoad;
  }
  (document.head || document.getElementsByTagName('head')[0] || document.body).appendChild(script);
  return script;
}

function initializeTracker(tracker: PublicMarketingTracker, publicId: string) {
  if (typeof window === 'undefined') return;
  window.__norivaLoadedTrackers = window.__norivaLoadedTrackers || {};
  const loadKey = `${publicId}:${tracker.provider}:${tracker.trackingId}`;
  if (window.__norivaLoadedTrackers[loadKey]) return;

  switch (tracker.provider) {
    case 'metricool': {
      // Official Metricool JS tracking mechanism:
      // loadScript(function(){ beTracker.t({ hash: "<trackingHash>" }) })
      const scriptSrc = tracker.scriptUrl || 'https://tracker.metricool.com/resources/be.js';
      const hash = tracker.trackingId;
      let fired = false;
      const fireBeacon = () => {
        if (fired) return;
        if (window.beTracker && typeof window.beTracker.t === 'function') {
          fired = true;
          window.beTracker.t({ hash });
        }
      };
      appendExternalScript(`noriva-metricool-${publicId}`, scriptSrc, fireBeacon);
      window.__norivaLoadedTrackers[loadKey] = true;
      break;
    }

    case 'ga4': {
      const id = tracker.trackingId;
      window.dataLayer = window.dataLayer || [];
      window.gtag =
        window.gtag ||
        function gtag(...args: unknown[]) {
          window.dataLayer!.push(args);
        };
      window.gtag('js', new Date());
      window.gtag('config', id, { anonymize_ip: true });
      appendExternalScript(
        `noriva-ga4-${id}`,
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`,
      );
      window.__norivaLoadedTrackers[loadKey] = true;
      break;
    }

    case 'google_ads': {
      const id = tracker.trackingId;
      window.dataLayer = window.dataLayer || [];
      window.gtag =
        window.gtag ||
        function gtag(...args: unknown[]) {
          window.dataLayer!.push(args);
        };
      window.gtag('js', new Date());
      window.gtag('config', id);
      appendExternalScript(
        `noriva-gads-${id}`,
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`,
      );
      window.__norivaLoadedTrackers[loadKey] = true;
      break;
    }

    case 'gtm': {
      const id = tracker.trackingId;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      appendExternalScript(
        `noriva-gtm-${id}`,
        `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`,
      );
      window.__norivaLoadedTrackers[loadKey] = true;
      break;
    }

    case 'meta_pixel': {
      const id = tracker.trackingId;
      if (!window.fbq) {
        const fbqQueue: unknown[][] = [];
        const stub = (...args: unknown[]) => {
          fbqQueue.push(args);
        };
        (stub as unknown as { queue: unknown[][]; loaded: boolean; version: string }).queue = fbqQueue;
        (stub as unknown as { loaded: boolean }).loaded = true;
        (stub as unknown as { version: string }).version = '2.0';
        window.fbq = stub;
        window._fbq = stub;
      }
      window.fbq('init', id);
      window.fbq('track', 'PageView');
      appendExternalScript('noriva-meta-pixel', 'https://connect.facebook.net/en_US/fbevents.js');
      window.__norivaLoadedTrackers[loadKey] = true;
      break;
    }

    case 'tiktok_pixel': {
      const id = tracker.trackingId;
      appendExternalScript(
        `noriva-tiktok-${id}`,
        `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${encodeURIComponent(id)}&lib=ttq`,
        () => {
          window.ttq?.load?.(id);
          window.ttq?.page?.();
        },
      );
      window.__norivaLoadedTrackers[loadKey] = true;
      break;
    }

    case 'snapchat_pixel': {
      const id = tracker.trackingId;
      appendExternalScript('noriva-snapchat-pixel', 'https://sc-static.net/scevent.min.js', () => {
        if (typeof window.snaptr === 'function') {
          window.snaptr('init', id);
          window.snaptr('track', 'PAGE_VIEW');
        }
      });
      window.__norivaLoadedTrackers[loadKey] = true;
      break;
    }

    case 'clarity': {
      const id = tracker.trackingId;
      appendExternalScript(
        `noriva-clarity-${id}`,
        `https://www.clarity.ms/tag/${encodeURIComponent(id)}`,
      );
      window.__norivaLoadedTrackers[loadKey] = true;
      break;
    }

    default:
      // gsc is emitted as a <meta> tag in generateMetadata; whatsapp_business is server/click tracked.
      break;
  }
}

export function MarketingTrackers({
  publicId,
  locale,
  trackers,
}: {
  publicId: string;
  locale: Locale;
  trackers: PublicMarketingTracker[];
}) {
  // Only browser-script providers participate in client-side loading & consent UI.
  const scriptTrackers = useMemo(
    () => trackers.filter((t) => t.provider !== 'gsc' && t.provider !== 'whatsapp_business'),
    [trackers],
  );

  const needsConsentPrompt = useMemo(
    () => scriptTrackers.some((t) => t.consentRequired),
    [scriptTrackers],
  );

  const [consent, setConsent] = useState<ConsentState>('pending');
  const [hydrated, setHydrated] = useState(false);
  const [loadedProviders, setLoadedProviders] = useState<string[]>([]);
  const mountedRef = useRef(false);

  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;
    const timer = setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(consentStorageKey(publicId));
        if (stored === 'granted' || stored === 'denied') {
          setConsent(stored);
        }
      } catch {
        // Storage unavailable (private mode) — keep pending.
      }
      setHydrated(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [publicId]);

  useEffect(() => {
    if (!hydrated || scriptTrackers.length === 0) return;
    const dnt = isDntActive();
    const active: string[] = [];

    for (const tracker of scriptTrackers) {
      if (consent === 'denied') continue;
      if (tracker.consentRequired && consent !== 'granted') continue;
      if (!tracker.consentRequired && tracker.respectDnt && dnt && consent !== 'granted') continue;
      initializeTracker(tracker, publicId);
      active.push(tracker.provider);
    }

    if (active.length > 0) {
      const timer = setTimeout(() => setLoadedProviders(active), 0);
      return () => clearTimeout(timer);
    }
  }, [hydrated, consent, scriptTrackers, publicId]);

  if (scriptTrackers.length === 0) return null;

  const isAr = locale === 'ar';
  const showBanner = hydrated && needsConsentPrompt && consent === 'pending';

  const handleDecision = (decision: 'granted' | 'denied') => {
    try {
      window.localStorage.setItem(consentStorageKey(publicId), decision);
    } catch {
      // Ignore storage failures.
    }
    setConsent(decision);
  };

  return (
    <div
      data-marketing-trackers=""
      data-public-id={publicId}
      data-consent-state={consent}
      data-trackers-active={loadedProviders.join(',')}
    >
      {showBanner ? (
        <aside
          role="region"
          aria-label={isAr ? 'تفضيلات الخصوصية والتحليلات' : 'Privacy and analytics preferences'}
          data-tracking-consent-banner=""
          style={{
            position: 'fixed',
            bottom: '4.75rem',
            insetInlineStart: '1rem',
            insetInlineEnd: '1rem',
            maxWidth: '34rem',
            marginInline: 'auto',
            zIndex: 60,
            background: '#0b203d',
            color: '#f8fafc',
            border: '1px solid rgba(213, 170, 85, 0.45)',
            borderRadius: '14px',
            padding: '0.85rem 1rem',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            fontSize: '0.82rem',
          }}
        >
          <p style={{ margin: 0, flex: '1 1 16rem', lineHeight: 1.5, color: '#e2e8f0' }}>
            {isAr
              ? 'نستخدم أدوات تحليل الزيارات لتحسين تجربة القائمة والعروض. يمكنك القبول أو الرفض في أي وقت.'
              : 'We use visit analytics tools to improve the menu and offers experience. You may accept or decline.'}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              data-consent-decline=""
              onClick={() => handleDecision('denied')}
              style={{
                background: 'transparent',
                color: '#cbd5e1',
                border: '1px solid rgba(203, 213, 225, 0.35)',
                borderRadius: '8px',
                padding: '0.45rem 0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {isAr ? 'رفض' : 'Decline'}
            </button>
            <button
              type="button"
              data-consent-accept=""
              onClick={() => handleDecision('granted')}
              style={{
                background: '#d5aa55',
                color: '#0b203d',
                border: 'none',
                borderRadius: '8px',
                padding: '0.45rem 0.95rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {isAr ? 'قبول' : 'Accept'}
            </button>
          </div>
        </aside>
      ) : null}
    </div>
  );
}
