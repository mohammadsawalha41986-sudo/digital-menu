ALTER TABLE "customer_orders" ADD COLUMN "branchKey" TEXT;
CREATE INDEX "customer_orders_businessId_branchKey_createdAt_idx"
  ON "customer_orders"("businessId", "branchKey", "createdAt");
