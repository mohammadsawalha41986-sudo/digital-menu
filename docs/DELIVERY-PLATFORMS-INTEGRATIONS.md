# Delivery Platforms & Sales Channel Integrations — Architecture, Operations & Credentials Guide

## 1. Supported Platforms & Sales Channels (14 Channels)
All platforms share a single unified pricing, margin, export, and tracking architecture (`src/lib/channel-pricing.ts`, `src/server/admin/channel-listings.ts`, `src/server/channels/platforms.ts`):

| Platform / Channel | Category | CSV / Excel Export & Import | Per-Branch Settings & Overrides | Click & UTM Tracking + QR | Official API Sync Support | Required Server Environment Variables |
|---|---|---|---|---|---|---|
| **HungerStation** (`hungerstation`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/hungerstation`) | Partner API Restricted (or via Deliverect) | `HUNGERSTATION_API_BASE_URL`, `HUNGERSTATION_CLIENT_ID`, `HUNGERSTATION_CLIENT_SECRET` |
| **Jahez** (`jahez`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/jahez`) | Partner API Restricted (or via Deliverect) | `JAHEZ_API_BASE_URL`, `JAHEZ_API_KEY`, `JAHEZ_MERCHANT_SECRET` |
| **Keeta** (`keeta`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/keeta`) | Partner API Restricted (or via Deliverect) | `KEETA_API_BASE_URL`, `KEETA_APP_ID`, `KEETA_APP_SECRET` |
| **Ninja** (`ninja`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/ninja`) | Partner API Restricted | `NINJA_API_BASE_URL`, `NINJA_API_TOKEN` |
| **The Chefz** (`the-chefz`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/the-chefz`) | Partner API Restricted | `THECHEFZ_API_BASE_URL`, `THECHEFZ_API_KEY` |
| **Noon Food** (`noon-food`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/noon-food`) | Partner API Restricted (or via Deliverect) | `NOON_FOOD_API_BASE_URL`, `NOON_FOOD_API_KEY`, `NOON_FOOD_MERCHANT_ID` |
| **ToYou** (`toyou`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/toyou`) | Partner API Restricted | `TOYOU_API_BASE_URL`, `TOYOU_API_KEY` |
| **Careem** (`careem`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/careem`) | Partner API Restricted (or via Deliverect) | `CAREEM_API_BASE_URL`, `CAREEM_CLIENT_ID`, `CAREEM_CLIENT_SECRET` |
| **Mrsool** (`mrsool`) | Aggregator | Yes (Partner template) | Yes | Yes (`/go/{publicId}/mrsool`) | Partner API Restricted | `MRSOOL_API_BASE_URL`, `MRSOOL_API_KEY` |
| **Deliverect** (`deliverect`) | POS Middleware | Yes (PLU template) | Yes | Yes (`/go/{publicId}/deliverect`) | **Official REST/OAuth API Supported** (Menu, Orders, Settlement) | `DELIVERECT_API_BASE_URL`, `DELIVERECT_CLIENT_ID`, `DELIVERECT_CLIENT_SECRET`, `DELIVERECT_ACCOUNT_ID` |
| **Website** (`website`) | Direct | Yes | Yes | Yes (`/go/{publicId}/website`) | Native Built-in | None required |
| **WhatsApp** (`whatsapp`) | Direct | Yes | Yes | Yes (`/go/{publicId}/whatsapp`) | Native Built-in | None required |
| **Direct Delivery** (`direct-delivery`) | Direct | Yes | Yes | Yes (`/go/{publicId}/direct-delivery`) | Native Built-in | None required |
| **Pickup** (`pickup`) | Direct | Yes | Yes | Yes (`/go/{publicId}/pickup`) | Native Built-in | None required |

---

## 2. Core Guarantees & Isolation Rules
1. **Strict Restaurant & Branch Isolation**:
   - Every table (`branch_channel_configs`, `branch_channel_item_overrides`, `channel_click_events`, `channel_sync_runs`) is scoped by `businessId` and optional `branchId`.
   - Staff with branch-scoped `BusinessMembership.branchId` can only read/write their assigned branch and are rejected with `TenantAccessError` when probing another branch or restaurant.
2. **Base Public Menu Price Independence**:
   - Editing `ChannelListing`, bulk channel updates, CSV/Excel imports, or `BranchChannelItemOverride` **never modifies `MenuItem.priceMinor`**.
3. **Zero Internal Financial Leakage in Exports**:
   - All CSV (with UTF-8 BOM for Arabic Excel compatibility) and `.xlsx` partner templates strictly omit `costMinor`, `commissionBps`, `paymentBps`, `feeTaxBps`, `deliveryMinor`, `settlementMinor`, and `contributionMinor`.
4. **Strict Separation of Outbound Clicks vs Confirmed Revenue**:
   - Outbound clicks through `/go/{publicId}/{channelSlug}` are recorded exclusively in `channel_click_events` with UTM parameters (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`) and privacy-hashed daily visitor keys.
   - Confirmed orders and actual revenue are read exclusively from `customer_orders` (excluding `CANCELLED`). Clicks are **never** inflated into estimated sales or orders.
5. **Honest External API Integration (Zero Simulation)**:
   - API sync actions (`MENU_SYNC`, `ORDER_SYNC`, `SETTLEMENT_RECONCILIATION`) check actual server environment credentials before attempting any outbound request.
   - When external partner credentials are not provisioned in the server environment, the system records `BLOCKED_NO_CREDENTIALS` in `channel_sync_runs` and displays the exact missing environment variables — it **never** fakes a connected status or simulated sync success.

---

## 3. Admin Surfaces & Endpoints
- **Centralized Multi-Restaurant Dashboard**: `/admin/delivery-platforms`
- **Per-Restaurant & Per-Branch Integrations Hub**: `/admin/businesses/{businessId}/channels`
- **Channel Pricing, Bulk Updates & Profitability Matrix**: `/admin/businesses/{businessId}/channel-pricing`
- **CSV / Excel Export Endpoint**: `/admin/businesses/{businessId}/channel-pricing/export?channel={channel}&format={csv|xlsx}&template={standard|partner}`
- **Tracked Ordering Link QR Download**: `/admin/businesses/{businessId}/channels/qr?channel={channel}&branchId={branchId}`
- **Public Tracked Redirect Endpoint**: `/go/{publicId}/{channelSlug}?branch={branchKey}&utm_source=...&utm_medium=...&utm_campaign=...`
- **Custom Delivery Platforms**: Any restaurant or branch can add regional/custom delivery apps (`isCustomPlatform = true`) directly from `/admin/businesses/{businessId}/channels`, reusing the unified `BranchChannelConfig`, `ChannelListing`, `/go/` tracking, and QR generator.
- **Explicit 7-Stage Connectivity Matrix**: Every delivery platform card reports 7 independent statuses (never fabricated):
  1. External ordering link connected
  2. Outbound click tracking enabled
  3. Official API credentials configured
  4. API connection verified
  5. Menu synchronization enabled
  6. Order synchronization enabled
  7. Settlement reconciliation enabled

---

## 4. Marketing & Tracking Integrations Center (10 Providers)

- **Centralized Multi-Restaurant Hub**: `/admin/marketing`
- **Per-Restaurant & Per-Branch Integrations & 18-Metric Attribution**: `/admin/businesses/{businessId}/marketing`
- **Supported Providers**: Metricool, Google Analytics 4, Google Tag Manager, Google Ads, Google Search Console (`google-site-verification` meta tag), Meta Pixel, TikTok Pixel, Snapchat Pixel, Microsoft Clarity, and WhatsApp Business.
- **Strict Tenant & Security Boundaries**:
  - Tracking identifiers are validated against strict regex allowlists (`src/lib/marketing-integrations.ts`) to prevent XSS/script injection.
  - Scripts load **exclusively** on the configured restaurant's public menu pages (`/m/{publicId}...`) under `PUBLIC_MENU_CSP` in `next.config.ts` and are subject to explicit visitor privacy consent & Do-Not-Track (`DNT`) rules.
  - Admin routes (`/admin/*`) retain strict `'self'` CSP (`script-src 'self' 'unsafe-inline'`, `connect-src 'self'`) and never load third-party trackers.
- **Asad Alhamra Albukhari (`DG9PP1`) — Metricool Official Configuration**:
  - Brand ID: `8966832`
  - Tracking Hash: `6be60e01c37b4473e7937042a3031a2c`
  - Script URL: `https://tracker.metricool.com/resources/be.js` (invokes `beTracker.t({ hash: "6be60e01c37b4473e7937042a3031a2c" })` emitting beacon `https://tracker.metricool.com/c3po.jpg?...`)
  - Seeded idempotently via `prisma/migrations/20261216140000_marketing_integrations_center/migration.sql` with initial status `CONFIGURED` (never pre-marked `VERIFIED` without real evidence).
- **Honest ROAS & Ad Spend Ledger**:
  - `ROAS = Confirmed Revenue / Verified Ad Spend` is calculated **only** when both confirmed non-cancelled orders (`customer_orders`) and verified advertising spend (`marketing_ad_spends`) exist; otherwise displayed as unavailable.

