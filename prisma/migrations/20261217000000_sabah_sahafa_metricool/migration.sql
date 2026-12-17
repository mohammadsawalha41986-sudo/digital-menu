-- Metricool web tracker for Sabah Al Leil — Al Sahafa (/m/SBH001).
-- Data-only, idempotent and scoped strictly to SBH001. Uses Sabah's own hash
-- (never Asad's). If an admin has already entered a tracking hash for this
-- restaurant, it is left untouched.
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
  'sabah_metricool_sbh001',
  b."id",
  NULL,
  '__business__',
  'metricool',
  true,
  NULL,
  '6f55b3620f111cea474001fbf7073dc4',
  'https://tracker.metricool.com/resources/be.js',
  true,
  true,
  'CONFIGURED',
  'Official Metricool tracker for Sabah Al Leil — Al Sahafa (/m/SBH001).',
  CURRENT_TIMESTAMP
FROM "businesses" b
WHERE b."publicId" = 'SBH001'
ON CONFLICT ("businessId", "scopeKey", "provider") DO UPDATE SET
  "isEnabled" = true,
  "trackingId" = EXCLUDED."trackingId",
  "scriptUrl" = EXCLUDED."scriptUrl",
  "verificationStatus" = 'CONFIGURED',
  "notes" = EXCLUDED."notes",
  "updatedAt" = CURRENT_TIMESTAMP
WHERE COALESCE(btrim("marketing_integrations"."trackingId"), '') = '';
