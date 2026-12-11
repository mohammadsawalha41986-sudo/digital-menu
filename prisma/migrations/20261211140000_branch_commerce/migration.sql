ALTER TABLE "branches" ADD COLUMN "deliveryOverride" JSONB;

CREATE TABLE "branch_channel_listings" (
  "branchId" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "priceMinor" INTEGER NOT NULL,
  "available" BOOLEAN NOT NULL DEFAULT true,
  "discountMinor" INTEGER NOT NULL,
  "deliveryMinor" INTEGER NOT NULL,
  "fixedPaymentMinor" INTEGER NOT NULL,
  "commissionBps" INTEGER NOT NULL,
  "paymentBps" INTEGER NOT NULL,
  "feeTaxBps" INTEGER NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "branch_channel_listings_pkey" PRIMARY KEY ("branchId", "itemId", "channel"),
  CONSTRAINT "branch_channel_listings_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "branch_channel_listings_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "branch_channel_listings_itemId_idx" ON "branch_channel_listings"("itemId");
