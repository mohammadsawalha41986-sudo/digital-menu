CREATE TABLE "channel_price_history" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "previousMinor" INTEGER,
    "priceMinor" INTEGER NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "channel_price_history_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "channel_price_history_itemId_channel_changedAt_idx"
    ON "channel_price_history"("itemId", "channel", "changedAt");

ALTER TABLE "channel_price_history" ADD CONSTRAINT "channel_price_history_itemId_channel_fkey"
    FOREIGN KEY ("itemId", "channel") REFERENCES "channel_listings"("itemId", "channel")
    ON DELETE CASCADE ON UPDATE CASCADE;
