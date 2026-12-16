-- NORIVA Digital Menu — Global Marketing Integrations Center & Delivery Platforms Upgrade
-- 100% additive & non-destructive migration layered cleanly on top of 20261212130000_legacy_branch_fallback.
-- Preserves all existing businesses, branches, menus, items, prices, listings, orders, customers, media, and QR codes.

-- 1. Privacy-safe UTM & referrer domain attribution on analytics_events
ALTER TABLE "analytics_events"
  ADD COLUMN IF NOT EXISTS "utmSource" TEXT,
  ADD COLUMN IF NOT EXISTS "utmMedium" TEXT,
  ADD COLUMN IF NOT EXISTS "utmCampaign" TEXT,
  ADD COLUMN IF NOT EXISTS "referrerHost" TEXT;

CREATE INDEX IF NOT EXISTS "analytics_events_businessId_createdAt_utmSource_idx"
  ON "analytics_events"("businessId", "createdAt", "utmSource");

-- 2. Allow all 14 standard channels + Custom Delivery Platforms in existing channel_listings
ALTER TABLE "channel_listings"
  DROP CONSTRAINT IF EXISTS "channel_listings_channel_check";

ALTER TABLE "channel_listings"
  ADD CONSTRAINT "channel_listings_channel_check" CHECK (char_length(btrim("channel")) BETWEEN 2 AND 60);

-- 3. Per-restaurant & per-branch Delivery Platform / Sales Channel configurations
CREATE TABLE IF NOT EXISTS "branch_channel_configs" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "branchId" TEXT,
  "scopeKey" TEXT NOT NULL DEFAULT '__business__',
  "channel" TEXT NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT false,
  "showOnStorefront" BOOLEAN NOT NULL DEFAULT true,
  "displayNameAr" TEXT,
  "displayNameEn" TEXT,
  "isCustomPlatform" BOOLEAN NOT NULL DEFAULT false,
  "platformRestaurantId" TEXT,
  "platformBranchId" TEXT,
  "storeUrl" TEXT,
  "orderingUrl" TEXT,
  "logoUrl" TEXT,
  "commissionBps" INTEGER NOT NULL DEFAULT 0,
  "paymentBps" INTEGER NOT NULL DEFAULT 0,
  "fixedPaymentMinor" INTEGER NOT NULL DEFAULT 0,
  "feeTaxBps" INTEGER NOT NULL DEFAULT 1500,
  "deliveryChargeMinor" INTEGER NOT NULL DEFAULT 0,
  "promoContributionBps" INTEGER NOT NULL DEFAULT 0,
  "targetMarginBps" INTEGER NOT NULL DEFAULT 2500,
  "lowMarginAlertBps" INTEGER NOT NULL DEFAULT 1000,
  "utmSource" TEXT,
  "utmMedium" TEXT,
  "utmCampaign" TEXT,
  "utmContent" TEXT,
  "apiEndpoint" TEXT,
  "apiEnvPrefix" TEXT,
  "apiConnectionVerified" BOOLEAN NOT NULL DEFAULT false,
  "apiVerifiedAt" TIMESTAMP(3),
  "apiVerificationMessage" TEXT,
  "menuSyncEnabled" BOOLEAN NOT NULL DEFAULT false,
  "orderSyncEnabled" BOOLEAN NOT NULL DEFAULT false,
  "settlementSyncEnabled" BOOLEAN NOT NULL DEFAULT false,
  "lastSyncStatus" TEXT NOT NULL DEFAULT 'NOT_CONFIGURED',
  "lastSyncAt" TIMESTAMP(3),
  "lastSyncMessage" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "branch_channel_configs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "branch_channel_configs_businessId_scopeKey_channel_key"
  ON "branch_channel_configs"("businessId", "scopeKey", "channel");
CREATE INDEX IF NOT EXISTS "branch_channel_configs_businessId_isEnabled_idx"
  ON "branch_channel_configs"("businessId", "isEnabled");
CREATE INDEX IF NOT EXISTS "branch_channel_configs_branchId_channel_idx"
  ON "branch_channel_configs"("branchId", "channel");

ALTER TABLE "branch_channel_configs"
  DROP CONSTRAINT IF EXISTS "branch_channel_configs_businessId_fkey";
ALTER TABLE "branch_channel_configs"
  ADD CONSTRAINT "branch_channel_configs_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "branch_channel_configs"
  DROP CONSTRAINT IF EXISTS "branch_channel_configs_branchId_fkey";
ALTER TABLE "branch_channel_configs"
  ADD CONSTRAINT "branch_channel_configs_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Outbound delivery platform click & UTM tracking (strictly separate from customer_orders)
CREATE TABLE IF NOT EXISTS "channel_click_events" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "branchId" TEXT,
  "channel" TEXT NOT NULL,
  "destinationUrl" TEXT,
  "utmSource" TEXT,
  "utmMedium" TEXT,
  "utmCampaign" TEXT,
  "utmContent" TEXT,
  "referrer" TEXT,
  "device" TEXT NOT NULL DEFAULT 'other',
  "visitorHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "channel_click_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "channel_click_events_businessId_channel_createdAt_idx"
  ON "channel_click_events"("businessId", "channel", "createdAt");
CREATE INDEX IF NOT EXISTS "channel_click_events_businessId_branchId_createdAt_idx"
  ON "channel_click_events"("businessId", "branchId", "createdAt");
CREATE INDEX IF NOT EXISTS "channel_click_events_businessId_utmCampaign_idx"
  ON "channel_click_events"("businessId", "utmCampaign");

ALTER TABLE "channel_click_events"
  DROP CONSTRAINT IF EXISTS "channel_click_events_businessId_fkey";
ALTER TABLE "channel_click_events"
  ADD CONSTRAINT "channel_click_events_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "channel_click_events"
  DROP CONSTRAINT IF EXISTS "channel_click_events_branchId_fkey";
ALTER TABLE "channel_click_events"
  ADD CONSTRAINT "channel_click_events_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. Official API synchronization & reconciliation audit ledger (never fabricates success)
CREATE TABLE IF NOT EXISTS "channel_sync_runs" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "branchId" TEXT,
  "channel" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "recordsCount" INTEGER NOT NULL DEFAULT 0,
  "triggeredBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "channel_sync_runs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "channel_sync_runs_businessId_channel_createdAt_idx"
  ON "channel_sync_runs"("businessId", "channel", "createdAt");

ALTER TABLE "channel_sync_runs"
  DROP CONSTRAINT IF EXISTS "channel_sync_runs_businessId_fkey";
ALTER TABLE "channel_sync_runs"
  ADD CONSTRAINT "channel_sync_runs_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "channel_sync_runs"
  DROP CONSTRAINT IF EXISTS "channel_sync_runs_branchId_fkey";
ALTER TABLE "channel_sync_runs"
  ADD CONSTRAINT "channel_sync_runs_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "channel_sync_runs"
  DROP CONSTRAINT IF EXISTS "channel_sync_runs_triggeredBy_fkey";
ALTER TABLE "channel_sync_runs"
  ADD CONSTRAINT "channel_sync_runs_triggeredBy_fkey"
  FOREIGN KEY ("triggeredBy") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 6. Global Marketing & Tracking Integrations Center (10 providers, per-restaurant & per-branch)
CREATE TABLE IF NOT EXISTS "marketing_integrations" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "branchId" TEXT,
  "scopeKey" TEXT NOT NULL DEFAULT '__business__',
  "provider" TEXT NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT false,
  "brandId" TEXT,
  "trackingId" TEXT,
  "secondaryId" TEXT,
  "scriptUrl" TEXT,
  "consentRequired" BOOLEAN NOT NULL DEFAULT true,
  "respectDnt" BOOLEAN NOT NULL DEFAULT true,
  "verificationStatus" TEXT NOT NULL DEFAULT 'UNCONFIGURED',
  "verifiedAt" TIMESTAMP(3),
  "verificationEvidence" JSONB,
  "lastCheckedAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "marketing_integrations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "marketing_integrations_provider_check" CHECK (
    "provider" IN (
      'metricool',
      'ga4',
      'gtm',
      'google_ads',
      'gsc',
      'meta_pixel',
      'tiktok_pixel',
      'snapchat_pixel',
      'clarity',
      'whatsapp_business'
    )
  ),
  CONSTRAINT "marketing_integrations_status_check" CHECK (
    "verificationStatus" IN ('UNCONFIGURED', 'CONFIGURED', 'VERIFIED', 'FAILED')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS "marketing_integrations_businessId_scopeKey_provider_key"
  ON "marketing_integrations"("businessId", "scopeKey", "provider");
CREATE INDEX IF NOT EXISTS "marketing_integrations_businessId_isEnabled_idx"
  ON "marketing_integrations"("businessId", "isEnabled");

ALTER TABLE "marketing_integrations"
  DROP CONSTRAINT IF EXISTS "marketing_integrations_businessId_fkey";
ALTER TABLE "marketing_integrations"
  ADD CONSTRAINT "marketing_integrations_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketing_integrations"
  DROP CONSTRAINT IF EXISTS "marketing_integrations_branchId_fkey";
ALTER TABLE "marketing_integrations"
  ADD CONSTRAINT "marketing_integrations_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 7. Verified Advertising Expenditure ledger for honest ROAS
CREATE TABLE IF NOT EXISTS "marketing_ad_spends" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "branchId" TEXT,
  "provider" TEXT NOT NULL,
  "campaignName" TEXT NOT NULL,
  "utmCampaign" TEXT,
  "periodStart" TIMESTAMP(3) NOT NULL,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "spendMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'SAR',
  "source" TEXT NOT NULL DEFAULT 'MANUAL_VERIFIED',
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "marketing_ad_spends_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "marketing_ad_spends_spend_nonneg" CHECK ("spendMinor" >= 0)
);

CREATE INDEX IF NOT EXISTS "marketing_ad_spends_businessId_periodStart_periodEnd_idx"
  ON "marketing_ad_spends"("businessId", "periodStart", "periodEnd");

ALTER TABLE "marketing_ad_spends"
  DROP CONSTRAINT IF EXISTS "marketing_ad_spends_businessId_fkey";
ALTER TABLE "marketing_ad_spends"
  ADD CONSTRAINT "marketing_ad_spends_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "marketing_ad_spends"
  DROP CONSTRAINT IF EXISTS "marketing_ad_spends_branchId_fkey";
ALTER TABLE "marketing_ad_spends"
  ADD CONSTRAINT "marketing_ad_spends_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 8. First configured restaurant integration: Asad Alhamra Albukhari (DG9PP1) Metricool Brand 8966832.
-- Strictly scoped to DG9PP1 only; NEVER applied to any other restaurant.
INSERT INTO "marketing_integrations" (
  "id",
  "businessId",
  "branchId",
  "scopeKey",
  "provider",
  "isEnabled",
  "brandId",
  "trackingId",
  "scriptUrl",
  "consentRequired",
  "respectDnt",
  "verificationStatus",
  "notes",
  "updatedAt"
)
SELECT
  'asad_metricool_dg9pp1',
  b."id",
  NULL,
  '__business__',
  'metricool',
  true,
  '8966832',
  '6be60e01c37b4473e7937042a3031a2c',
  'https://tracker.metricool.com/resources/be.js',
  true,
  true,
  'CONFIGURED',
  'Official Metricool Brand 8966832 configuration for Asad Alhamra Albukhari (/m/DG9PP1).',
  CURRENT_TIMESTAMP
FROM "businesses" b
WHERE b."publicId" = 'DG9PP1'
ON CONFLICT ("businessId", "scopeKey", "provider") DO NOTHING;
