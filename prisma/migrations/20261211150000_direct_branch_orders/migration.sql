ALTER TABLE "branches"
  ADD COLUMN "directOrderPolicy" JSONB,
  ADD COLUMN "deliveryHours" JSONB;

ALTER TABLE "customer_orders"
  ADD COLUMN "fulfillment" JSONB,
  ADD COLUMN "courierName" TEXT,
  ADD COLUMN "courierPhone" TEXT;
