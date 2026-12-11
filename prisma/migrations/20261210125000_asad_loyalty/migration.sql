ALTER TABLE "customers" ADD COLUMN "loyaltyPoints" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "customers" ADD CONSTRAINT "customers_loyaltyPoints_nonnegative" CHECK ("loyaltyPoints" >= 0);

CREATE TABLE "loyalty_programs" (
    "businessId" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "spendStepMinor" INTEGER NOT NULL,
    "pointsPerStep" INTEGER NOT NULL,
    "rewardCost" INTEGER NOT NULL,
    "rewardName" TEXT NOT NULL,
    CONSTRAINT "loyalty_programs_pkey" PRIMARY KEY ("businessId"),
    CONSTRAINT "loyalty_programs_positive_values" CHECK ("spendStepMinor" > 0 AND "pointsPerStep" > 0 AND "rewardCost" > 0)
);

CREATE TABLE "loyalty_entries" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "pointsDelta" INTEGER NOT NULL,
    "rewardName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "loyalty_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "loyalty_entries_nonzero_delta" CHECK ("pointsDelta" <> 0)
);
CREATE UNIQUE INDEX "loyalty_entries_businessId_reference_key" ON "loyalty_entries"("businessId", "reference");
CREATE INDEX "loyalty_entries_businessId_createdAt_idx" ON "loyalty_entries"("businessId", "createdAt");
CREATE INDEX "loyalty_entries_customerId_idx" ON "loyalty_entries"("customerId");

ALTER TABLE "loyalty_programs" ADD CONSTRAINT "loyalty_programs_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "loyalty_entries" ADD CONSTRAINT "loyalty_entries_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
