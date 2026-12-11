CREATE TABLE "channel_listings" (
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
    CONSTRAINT "channel_listings_pkey" PRIMARY KEY ("itemId", "channel"),
    CONSTRAINT "channel_listings_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "menu_items"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "channel_listings_channel_check" CHECK ("channel" IN ('HungerStation', 'Keeta', 'Jahez', 'Ninja', 'The Chefz', 'ToYou', 'Website', 'WhatsApp', 'Direct Delivery')),
    CONSTRAINT "channel_listings_amounts_check" CHECK ("priceMinor" BETWEEN 0 AND 100000000 AND "discountMinor" BETWEEN 0 AND "priceMinor" AND "deliveryMinor" BETWEEN 0 AND 100000000 AND "fixedPaymentMinor" BETWEEN 0 AND 100000000),
    CONSTRAINT "channel_listings_rates_check" CHECK ("commissionBps" BETWEEN 0 AND 10000 AND "paymentBps" BETWEEN 0 AND 10000 AND "feeTaxBps" BETWEEN 0 AND 10000)
);

CREATE INDEX "channel_listings_channel_idx" ON "channel_listings"("channel");
