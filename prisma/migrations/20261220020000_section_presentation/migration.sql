-- Add independent presentation options; existing sections retain their appearance.
ALTER TABLE "menu_categories"
  ADD COLUMN "deviceStyles" JSONB,
  ADD COLUMN "sectionBannerMediaId" TEXT,
  ADD COLUMN "sectionBannerPosition" TEXT NOT NULL DEFAULT 'after';
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_sectionBannerMediaId_fkey"
  FOREIGN KEY ("sectionBannerMediaId") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
