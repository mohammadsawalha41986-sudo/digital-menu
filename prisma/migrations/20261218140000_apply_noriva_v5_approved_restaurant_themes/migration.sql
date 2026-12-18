-- NORIVA Digital Menu V5 — Approved Production Restaurant Themes Activation
-- Strictly additive, idempotent, brand-color-preserving, and 100% reversible.
--
-- Split into 4 sequential statements (executed atomically inside Prisma's
-- migration transaction) so PostgreSQL MVCC guarantees each step sees rows
-- created by the previous step:
-- 1. Ensure each matched restaurant has a `brand_themes` row (`ON CONFLICT DO NOTHING`).
-- 2. Archive each matched restaurant's exact pre-V5 BrandTheme baseline as v1
--    in `brand_theme_versions` (`ON CONFLICT DO NOTHING`) for instant 1-click Rollback.
-- 3. Merge ONLY `storefrontConfig` JSON settings (NEVER overwrites `colorPrimary`,
--    `colorSecondary`, `colorAccent`, logos, prices, items, URLs, QR codes, or
--    `marketing_integrations`).
-- 4. Record the activated V5 configuration as v2 in `brand_theme_versions`.
--
-- Approved 6-restaurant mapping:
--    - أسد الحمراء البخاري (DG9PP1)            -> arabian-premium
--    - صباح الليل – الصحافة (SBH001)           -> modern-casual
--    - صباح الليل – المروج (CXGS1B)            -> modern-casual
--    - صباح الليل – القيروان                   -> modern-casual
--    - تشيكنز بار (XAW8AW)                     -> cinematic-dark
--    - بخاري الشلة (Cloud Kitchen)             -> cloud-kitchen-express (cloudKitchenMode: true)

-- Step 1: Ensure every matched restaurant has a BrandTheme row.
INSERT INTO "brand_themes" ("id", "businessId", "updatedAt")
SELECT
  'v5_bt_' || b."id",
  b."id",
  CURRENT_TIMESTAMP
FROM "businesses" b
WHERE
  b."publicId" IN ('DG9PP1', 'SBH001', 'CXGS1B', 'XAW8AW')
  OR b."nameAr" ILIKE '%أسد الحمراء%'
  OR b."nameAr" ILIKE '%اسد الحمراء%'
  OR COALESCE(b."nameEn", '') ILIKE '%asad%hamra%'
  OR b."nameAr" ILIKE '%صباح الليل%'
  OR COALESCE(b."nameEn", '') ILIKE '%sabah%'
  OR b."nameAr" ILIKE '%تشيكنز بار%'
  OR b."nameAr" ILIKE '%تشكنز بار%'
  OR COALESCE(b."nameEn", '') ILIKE '%chickens bar%'
  OR b."nameAr" ILIKE '%الشلة%'
  OR b."nameAr" ILIKE '%الشله%'
  OR COALESCE(b."nameEn", '') ILIKE '%shalla%'
ON CONFLICT ("businessId") DO NOTHING;

-- Step 2: Archive each matched restaurant's exact pre-V5 BrandTheme baseline as v1.
INSERT INTO "brand_theme_versions" (
  "id",
  "businessId",
  "versionNumber",
  "label",
  "snapshot",
  "createdAt"
)
SELECT
  'v5_baseline_v1_' || bt."businessId",
  bt."businessId",
  1,
  'النسخة الأصلية قبل تفعيل V5 · Pre-V5 Baseline',
  jsonb_build_object(
    'colorPrimary', bt."colorPrimary",
    'colorSecondary', bt."colorSecondary",
    'colorAccent', bt."colorAccent",
    'colorBackground', bt."colorBackground",
    'colorSurface', bt."colorSurface",
    'colorText', bt."colorText",
    'colorMuted', bt."colorMuted",
    'colorBorder', bt."colorBorder",
    'menuPage', bt."menuPage",
    'menuCard', bt."menuCard",
    'menuPrice', bt."menuPrice",
    'menuSale', bt."menuSale",
    'fontHeading', bt."fontHeading",
    'fontBody', bt."fontBody",
    'radiusScale', bt."radiusScale",
    'textScale', bt."textScale",
    'spacing', bt."spacing",
    'imageShape', bt."imageShape",
    'variantKey', COALESCE(b."variantKey", 'a'),
    'storefrontConfig', COALESCE(bt."storefrontConfig", '{}'::jsonb)
  ),
  CURRENT_TIMESTAMP
FROM "businesses" b
JOIN "brand_themes" bt ON bt."businessId" = b."id"
WHERE
  b."publicId" IN ('DG9PP1', 'SBH001', 'CXGS1B', 'XAW8AW')
  OR b."nameAr" ILIKE '%أسد الحمراء%'
  OR b."nameAr" ILIKE '%اسد الحمراء%'
  OR COALESCE(b."nameEn", '') ILIKE '%asad%hamra%'
  OR b."nameAr" ILIKE '%صباح الليل%'
  OR COALESCE(b."nameEn", '') ILIKE '%sabah%'
  OR b."nameAr" ILIKE '%تشيكنز بار%'
  OR b."nameAr" ILIKE '%تشكنز بار%'
  OR COALESCE(b."nameEn", '') ILIKE '%chickens bar%'
  OR b."nameAr" ILIKE '%الشلة%'
  OR b."nameAr" ILIKE '%الشله%'
  OR COALESCE(b."nameEn", '') ILIKE '%shalla%'
ON CONFLICT ("businessId", "versionNumber") DO NOTHING;

-- Step 3: Merge ONLY storefrontConfig keys for the 6 approved restaurants.
WITH approved_targets AS (
  SELECT
    b."id" AS "businessId",
    CASE
      WHEN b."publicId" = 'DG9PP1'
        OR b."nameAr" ILIKE '%أسد الحمراء%'
        OR b."nameAr" ILIKE '%اسد الحمراء%'
        OR COALESCE(b."nameEn", '') ILIKE '%asad%hamra%'
      THEN 'arabian-premium'

      WHEN b."publicId" IN ('SBH001', 'CXGS1B')
        OR b."nameAr" ILIKE '%صباح الليل%'
        OR COALESCE(b."nameEn", '') ILIKE '%sabah%'
      THEN 'modern-casual'

      WHEN b."publicId" = 'XAW8AW'
        OR b."nameAr" ILIKE '%تشيكنز بار%'
        OR b."nameAr" ILIKE '%تشكنز بار%'
        OR COALESCE(b."nameEn", '') ILIKE '%chickens bar%'
      THEN 'cinematic-dark'

      WHEN b."nameAr" ILIKE '%الشلة%'
        OR b."nameAr" ILIKE '%الشله%'
        OR COALESCE(b."nameEn", '') ILIKE '%shalla%'
      THEN 'cloud-kitchen-express'
    END AS "themePreset"
  FROM "businesses" b
  WHERE
    b."publicId" IN ('DG9PP1', 'SBH001', 'CXGS1B', 'XAW8AW')
    OR b."nameAr" ILIKE '%أسد الحمراء%'
    OR b."nameAr" ILIKE '%اسد الحمراء%'
    OR COALESCE(b."nameEn", '') ILIKE '%asad%hamra%'
    OR b."nameAr" ILIKE '%صباح الليل%'
    OR COALESCE(b."nameEn", '') ILIKE '%sabah%'
    OR b."nameAr" ILIKE '%تشيكنز بار%'
    OR b."nameAr" ILIKE '%تشكنز بار%'
    OR COALESCE(b."nameEn", '') ILIKE '%chickens bar%'
    OR b."nameAr" ILIKE '%الشلة%'
    OR b."nameAr" ILIKE '%الشله%'
    OR COALESCE(b."nameEn", '') ILIKE '%shalla%'
)
UPDATE "brand_themes" bt
SET
  "storefrontConfig" = COALESCE(bt."storefrontConfig", '{}'::jsonb) ||
    CASE t."themePreset"
      WHEN 'arabian-premium' THEN jsonb_build_object(
        'themePreset', 'arabian-premium',
        'categoryStyle', 'circles',
        'cardStyle', 'elevated',
        'buttonStyle', 'pill',
        'mobileNavigation', true,
        'favoritesEnabled', true,
        'comboBuilderEnabled', true,
        'smartSellingEnabled', true,
        'deliveryChannelsBar', true,
        'chefsPickSection', true,
        'todaysOffersSection', true,
        'familyMealsSection', true,
        'cloudKitchenMode', false
      )
      WHEN 'modern-casual' THEN jsonb_build_object(
        'themePreset', 'modern-casual',
        'categoryStyle', 'circles',
        'cardStyle', 'elevated',
        'buttonStyle', 'rounded',
        'mobileNavigation', true,
        'favoritesEnabled', true,
        'comboBuilderEnabled', true,
        'smartSellingEnabled', true,
        'deliveryChannelsBar', true,
        'chefsPickSection', true,
        'todaysOffersSection', true,
        'familyMealsSection', true,
        'cloudKitchenMode', false
      )
      WHEN 'cinematic-dark' THEN jsonb_build_object(
        'themePreset', 'cinematic-dark',
        'categoryStyle', 'tiles',
        'cardStyle', 'bordered',
        'buttonStyle', 'pill',
        'mobileNavigation', true,
        'favoritesEnabled', true,
        'comboBuilderEnabled', true,
        'smartSellingEnabled', true,
        'deliveryChannelsBar', true,
        'chefsPickSection', true,
        'todaysOffersSection', true,
        'familyMealsSection', true,
        'cloudKitchenMode', false
      )
      WHEN 'cloud-kitchen-express' THEN jsonb_build_object(
        'themePreset', 'cloud-kitchen-express',
        'categoryStyle', 'pills',
        'cardStyle', 'bordered',
        'buttonStyle', 'rounded',
        'mobileNavigation', true,
        'favoritesEnabled', true,
        'comboBuilderEnabled', true,
        'smartSellingEnabled', true,
        'deliveryChannelsBar', true,
        'chefsPickSection', true,
        'todaysOffersSection', true,
        'familyMealsSection', true,
        'cloudKitchenMode', true
      )
    END,
  "publishedVersion" = GREATEST(bt."publishedVersion", 2),
  "updatedAt" = CURRENT_TIMESTAMP
FROM approved_targets t
WHERE bt."businessId" = t."businessId"
  AND t."themePreset" IS NOT NULL;

-- Step 4: Record the activated V5 state as v2 in brand_theme_versions.
INSERT INTO "brand_theme_versions" (
  "id",
  "businessId",
  "versionNumber",
  "label",
  "snapshot",
  "createdAt"
)
SELECT
  'v5_approved_v2_' || bt."businessId",
  bt."businessId",
  2,
  'NORIVA V5 · ' || COALESCE(bt."storefrontConfig"->>'themePreset', 'default'),
  jsonb_build_object(
    'colorPrimary', bt."colorPrimary",
    'colorSecondary', bt."colorSecondary",
    'colorAccent', bt."colorAccent",
    'colorBackground', bt."colorBackground",
    'colorSurface', bt."colorSurface",
    'colorText', bt."colorText",
    'colorMuted', bt."colorMuted",
    'colorBorder', bt."colorBorder",
    'menuPage', bt."menuPage",
    'menuCard', bt."menuCard",
    'menuPrice', bt."menuPrice",
    'menuSale', bt."menuSale",
    'fontHeading', bt."fontHeading",
    'fontBody', bt."fontBody",
    'radiusScale', bt."radiusScale",
    'textScale', bt."textScale",
    'spacing', bt."spacing",
    'imageShape', bt."imageShape",
    'variantKey', COALESCE(b."variantKey", 'a'),
    'storefrontConfig', COALESCE(bt."storefrontConfig", '{}'::jsonb)
  ),
  CURRENT_TIMESTAMP
FROM "businesses" b
JOIN "brand_themes" bt ON bt."businessId" = b."id"
WHERE
  bt."storefrontConfig"->>'themePreset' IN (
    'arabian-premium',
    'modern-casual',
    'cinematic-dark',
    'cloud-kitchen-express'
  )
ON CONFLICT ("businessId", "versionNumber") DO NOTHING;
