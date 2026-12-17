import type { NextConfig } from 'next';

/**
 * Security response headers (master spec §126).
 *
 * Two things shape this policy:
 *
 *  1. The public profile is server-rendered with **one** inline script — the
 *     ~900-byte analytics beacon in `src/server/profile/analytics-script.tsx`.
 *     Next's App Router also inlines its own bootstrap. Both mean a strict
 *     `script-src 'self'` would break the page, so the policy uses
 *     `'unsafe-inline'` for scripts and compensates elsewhere: no external
 *     script origin is permitted at all, so an injected `<script src>` has
 *     nowhere to load from, and `object-src 'none'` plus `base-uri 'self'`
 *     close the two classic bypasses.
 *
 *  2. Images come from the business's own uploads, served from this origin,
 *     plus `data:` for the QR previews the admin renders inline. Nothing else
 *     is allowed to embed.
 *
 * `frame-ancestors` is the modern form of X-Frame-Options; the older header is
 * sent too, because some corporate proxies still only read that one. Both are
 * set to same-origin rather than deny — see the note beside them.
 */
const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  // 'self', not 'none': the admin frames the *real* public profile in four
  // places — the Menu Studio's live preview, the template picker, and the
  // guided builder's style step and preview pane. 'none' blocks same-origin
  // framing too, which silently empties every one of those panes while the
  // page itself looks fine. Cross-origin framing, which is the actual
  // clickjacking threat, stays blocked.
  "frame-ancestors 'self'",
  "object-src 'none'",
  // The only third-party frame a profile may show is a restaurant's location
  // on Google Maps; everything else stays same-origin.
  "frame-src 'self' https://maps.google.com https://www.google.com",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  'upgrade-insecure-requests',
].join('; ');

/**
 * The embed exception.
 *
 * `/embed/*` exists to be put inside other people's websites, so it is the one
 * path where cross-origin framing is the feature rather than the attack. The
 * exception is declared here, in one auditable place, and is why embedding is
 * a distinct *path* rather than a query parameter any URL could carry.
 *
 * What it costs is bounded: those routes are read-only, carry no admin
 * surface, no form and no session-changing action, so there is nothing on them
 * for a clickjacking overlay to trick a visitor into clicking. `X-Frame-Options`
 * is omitted entirely rather than set to a value, because the old header has no
 * "allow any origin" form and sending it would override the CSP in the
 * browsers that still read it.
 */
const EMBED_CSP = CSP.replace("frame-ancestors 'self'", 'frame-ancestors *');

/**
 * The /sabah/* exception.
 *
 * `/sabah/*` is a self-contained Vite-built demo of the Sabah El Lail
 * restaurant template, kept as a static reference until the family is
 * ported into the Next templates registry. It needs Google Fonts (Cairo /
 * Tajawal / Outfit) and nothing else beyond the default policy. The scope
 * is one path prefix with no admin surface, so the extra style/font origin
 * does not widen anything that could be abused.
 */
const SABAH_CSP = CSP.replace(
  "style-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
).replace("font-src 'self' data:", "font-src 'self' data: https://fonts.gstatic.com");

const PUBLIC_MENU_CSP = CSP.replace(
  "script-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://connect.facebook.net https://analytics.tiktok.com https://sc-static.net https://www.clarity.ms https://scripts.clarity.ms",
)
  .replace(
    "connect-src 'self'",
    "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.facebook.com https://connect.facebook.net https://analytics.tiktok.com https://tr.snapchat.com https://www.clarity.ms https://*.clarity.ms",
  )
  .replace(
    "img-src 'self' data: blob:",
    "img-src 'self' data: blob: https://www.google-analytics.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.facebook.com https://analytics.tiktok.com https://tr.snapchat.com https://c.clarity.ms",
  )
  .replace(
    "frame-src 'self' https://maps.google.com https://www.google.com",
    "frame-src 'self' https://maps.google.com https://www.google.com https://www.googletagmanager.com",
  );

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CSP },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // The older header's equivalent of frame-ancestors 'self'.
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Every feature here stays off except location, which the cart and the
  // delivery settings use on this site's own pages.
  {
    key: 'Permissions-Policy',
    // Location is allowed for this site only: the cart asks for it to price
    // delivery by distance, and the browser still asks the visitor first.
    value: 'camera=(), microphone=(), geolocation=(self), payment=(), usb=(), interest-cohort=()',
  },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

/**
 * HSTS is production-only on purpose: sending it from a local HTTP dev server
 * pins `localhost` to HTTPS in the developer's browser, which is a genuinely
 * annoying thing to have to undo.
 */
const PRODUCTION_HEADERS =
  process.env.NODE_ENV === 'production'
    ? [
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=31536000; includeSubDomains',
        },
      ]
    : [];

const config: NextConfig = {
  reactStrictMode: true,
  // Emits a minimal server bundle for the Docker runtime image.
  output: 'standalone',
  // ExcelJS uses Node streams and lazy optional cloud adapters. Keep the
  // server-only library native; the in-memory menu import never calls S3.
  serverExternalPackages: ['exceljs'],
  poweredByHeader: false,

  experimental: {
    serverActions: {
      // Uploads (photos, logos, Excel, image ZIPs) go through Server Actions,
      // whose default 1MB cap refused an ordinary phone photo with a 413 the
      // form never showed. Big enough for a ZIP of photos, small enough that
      // an anonymous POST cannot make the server buffer much.
      bodySizeLimit: '25mb',
    },
  },

  async headers() {
    return [
      {
        // Everything except `/m`, `/embed` and `/sabah`. Next *appends* the headers
        // of every matching rule rather than letting a later rule win, so
        // every exception has to be carved out of the catch-all.
        source: '/((?!m/|m$|embed/|embed$|sabah/|sabah$).*)',
        headers: [...SECURITY_HEADERS, ...PRODUCTION_HEADERS],
      },
      {
        source: '/m/:path*',
        headers: [
          ...SECURITY_HEADERS.filter(
            (header) => header.key !== 'Content-Security-Policy',
          ),
          { key: 'Content-Security-Policy', value: PUBLIC_MENU_CSP },
          ...PRODUCTION_HEADERS,
        ],
      },
      {
        source: '/embed/:path*',
        headers: [
          ...SECURITY_HEADERS.filter(
            (header) =>
              header.key !== 'Content-Security-Policy' && header.key !== 'X-Frame-Options',
          ),
          { key: 'Content-Security-Policy', value: EMBED_CSP },
          ...PRODUCTION_HEADERS,
        ],
      },
      {
        source: '/sabah/:path*',
        headers: [
          ...SECURITY_HEADERS.filter(
            (header) => header.key !== 'Content-Security-Policy',
          ),
          { key: 'Content-Security-Policy', value: SABAH_CSP },
          ...PRODUCTION_HEADERS,
        ],
      },
    ];
  },
  async rewrites() {
    return [
      // Serve the Vite-built index when the user hits `/sabah` with no
      // trailing path; the Vite bundle references its own assets under
      // `/sabah/assets/*` so no further rewrites are needed.
      { source: '/sabah', destination: '/sabah/index.html' },
    ];
  },
};

export default config;
