-- NORIVA Digital Menu V5 — Approved Production Restaurant Themes Activation
-- Strictly additive, idempotent, brand-color-preserving, and 100% reversible.
--
-- 1. Archives each matched restaurant's exact pre-V5 BrandTheme baseline as v1
--    in `brand_theme_versions` (`ON CONFLICT DO NOTHING`) for instant 1-click Rollback.
-- 2. Merges ONLY `storefrontConfig` JSON settings (NEVER overwrites `colorPrimary`,
--    `colorSecondary`, `colorAccent`, logos, prices, items, URLs, QR codes, or
--    `marketing_integrations`).
-- 3. Applies the 6 approved NORIVA V5 templates:
--    - أسد الحمراء البخاري (DG9PP1)            -> arabian-premium
--    - صباح الليل – الصحافة (SBH001)           -> modern-casual
--    - صباح الليل – المروج (CXGS1B)            -> modern-casual
--    - صباح الليل – القيروان                   -> modern-casual
--    - تشيكنز بار (XAW8AW)                     -> cinematic-dark
--    - بخاري الشلة (Cloud Kitchen)             -> cloud-kitchen-express (cloudKitchenMode: true)

WITH approved_targets AS (
  SELECT
    b."id" AS "businessId",
    b."variantKey" AS "variantKey",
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
),
ensure_brand_rows AS (
  INSERT INTO "brand_themes" ("id", "businessId", "updatedAt")
  SELECT 'v5_bt_' || t."businessId", t."businessId", CURRENT_TIMESTAMP
  FROM approved_targets t
  WHERE t."themePreset" IS NOT NULL
  ON CONFLICT ("businessId") DO NOTHING
),
archive_v1_baseline AS (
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
      'variantKey', COALESCE(t."variantKey", 'a'),
      'storefrontConfig', COALESCE(bt."storefrontConfig", '{}'::jsonb)
    ),
    CURRENT_TIMESTAMP
  FROM approved_targets t
  JOIN "brand_themes" bt ON bt."businessId" = t."businessId"
  WHERE t."themePreset" IS NOT NULL
  ON CONFLICT ("businessId", "versionNumber") DO NOTHING
),
apply_v5_storefront AS (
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
    AND t."themePreset" IS NOT NULL
  RETURNING bt."businessId", bt."storefrontConfig", bt."colorPrimary", bt."colorSecondary",
    bt."colorAccent", bt."colorBackground", bt."colorSurface", bt."colorText", bt."colorMuted",
    bt."colorBorder", bt."menuPage", bt."menuCard", bt."menuPrice", bt."menuSale",
    bt."fontHeading", bt."fontBody", bt."radiusScale", bt."textScale", bt."spacing",
    bt."imageShape", t."variantKey", t."themePreset"
)
INSERT INTO "brand_theme_versions" (
  "id",
  "businessId",
  "versionNumber",
  "label",
  "snapshot",
  "createdAt"
)
SELECT
  'v5_approved_v2_' || a."businessId",
  a."businessId",
  2,
  'NORIVA V5 · ' || a."themePreset",
  jsonb_build_object(
    'colorPrimary', a."colorPrimary",
    'colorSecondary', a."colorSecondary",
    'colorAccent', a."colorAccent",
    'colorBackground', a."colorBackground",
    'colorSurface', a."colorSurface",
    'colorText', a."colorText",
    'colorMuted', a."colorMuted",
    'colorBorder', a."colorBorder",
    'menuPage', a."menuPage",
    'menuCard', a."menuCard",
    'menuPrice', a."menuPrice",
    'menuSale', a."menuSale",
    'fontHeading', a."fontHeading",
    'fontBody', a."fontBody",
    'radiusScale', a."radiusScale",
    'textScale', a."textScale",
    'spacing', a."spacing",
    'imageShape', a."imageShape",
    'variantKey', COALESCE(a."variantKey", 'a'),
    'storefrontConfig', a."storefrontConfig"
  ),
  CURRENT_TIMESTAMP
FROM apply_v5_storefront a
ON CONFLICT ("businessId", "versionNumber") DO NOTHING;
