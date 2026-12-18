-- NORIVA Digital Menu V5: Visual Studio Draft, Publish & Version History
-- Strictly additive migration: zero destructive DDL, zero data loss, 100% backward compatible.

ALTER TABLE "brand_themes"
  ADD COLUMN IF NOT EXISTS "draftTheme" JSONB,
  ADD COLUMN IF NOT EXISTS "draftUpdatedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "publishedVersion" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS "brand_theme_versions" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "versionNumber" INTEGER NOT NULL,
  "label" TEXT,
  "snapshot" JSONB NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "brand_theme_versions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "brand_theme_versions_businessId_versionNumber_key"
  ON "brand_theme_versions"("businessId", "versionNumber");

CREATE INDEX IF NOT EXISTS "brand_theme_versions_businessId_createdAt_idx"
  ON "brand_theme_versions"("businessId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'brand_theme_versions_businessId_fkey'
  ) THEN
    ALTER TABLE "brand_theme_versions"
      ADD CONSTRAINT "brand_theme_versions_businessId_fkey"
      FOREIGN KEY ("businessId") REFERENCES "businesses"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
