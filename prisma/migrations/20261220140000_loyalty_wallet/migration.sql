ALTER TABLE "customers" ADD COLUMN "loyaltyLifetimePoints" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN "loyaltyAccessHash" TEXT;
UPDATE "customers" c SET "loyaltyLifetimePoints" = GREATEST(c."loyaltyPoints", COALESCE(
  (SELECT SUM(e."pointsDelta") FROM "loyalty_entries" e WHERE e."customerId" = c.id AND e."businessId" = c."businessId" AND e."pointsDelta" > 0), 0));
CREATE UNIQUE INDEX "customers_loyaltyAccessHash_key" ON "customers"("loyaltyAccessHash");
ALTER TABLE "customers" ADD CONSTRAINT "customers_loyaltyLifetimePoints_nonnegative" CHECK ("loyaltyLifetimePoints" >= 0);
ALTER TABLE "loyalty_entries" ADD COLUMN "claimCode" TEXT, ADD COLUMN "claimedAt" TIMESTAMP(3), ADD COLUMN "note" TEXT;
CREATE UNIQUE INDEX "loyalty_entries_claimCode_key" ON "loyalty_entries"("claimCode");
CREATE TABLE "loyalty_rewards" (
  "id" TEXT PRIMARY KEY, "businessId" TEXT NOT NULL REFERENCES "loyalty_programs"("businessId") ON DELETE CASCADE ON UPDATE CASCADE,
  "nameAr" TEXT NOT NULL, "nameEn" TEXT, "points" INTEGER NOT NULL CHECK ("points" > 0),
  "minLifetimePoints" INTEGER NOT NULL DEFAULT 0 CHECK ("minLifetimePoints" >= 0), "enabled" BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX "loyalty_rewards_businessId_enabled_idx" ON "loyalty_rewards"("businessId","enabled");
CREATE TABLE "loyalty_tiers" (
  "id" TEXT PRIMARY KEY, "businessId" TEXT NOT NULL REFERENCES "loyalty_programs"("businessId") ON DELETE CASCADE ON UPDATE CASCADE,
  "nameAr" TEXT NOT NULL, "nameEn" TEXT, "threshold" INTEGER NOT NULL CHECK ("threshold" >= 0)
);
CREATE UNIQUE INDEX "loyalty_tiers_businessId_threshold_key" ON "loyalty_tiers"("businessId","threshold");
