ALTER TABLE "customer_orders" ADD COLUMN "trackingTokenHash" TEXT;
CREATE UNIQUE INDEX "customer_orders_trackingTokenHash_key" ON "customer_orders"("trackingTokenHash");
