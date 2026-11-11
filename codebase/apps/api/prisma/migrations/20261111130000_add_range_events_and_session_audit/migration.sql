-- Two things, both additive against a populated database.
--
-- 1. The sign-in and device behind every history row staff write. Three
--    tables already record who did something; they now also record which
--    sign-in it was done under and from what. Nullable and defaulted, so every
--    existing row keeps its meaning and simply predates the columns.
--
-- 2. A history for a client's approved range, which had none. ApprovedProduct
--    is hard-deleted on removal and on archive and has a composite key, so the
--    history cannot hang off it; this table stands alone and freezes the
--    product's code and name onto each entry.

-- CreateEnum
CREATE TYPE "RangeChange" AS ENUM ('approved', 'priced', 'removed', 'archived');

-- AlterTable
ALTER TABLE "AddressVersion"
  ADD COLUMN "sessionId" TEXT,
  ADD COLUMN "device" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "ip" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "OrderEvent"
  ADD COLUMN "sessionId" TEXT,
  ADD COLUMN "device" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "ip" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "ImportRun"
  ADD COLUMN "sessionId" TEXT,
  ADD COLUMN "device" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "ip" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "ApprovedProductEvent" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "productId" TEXT,
    "productCode" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "change" "RangeChange" NOT NULL,
    "detail" JSONB NOT NULL,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "byStaffId" TEXT,
    "byName" TEXT NOT NULL,
    "sessionId" TEXT,
    "device" TEXT NOT NULL DEFAULT '',
    "ip" TEXT NOT NULL DEFAULT '',
    "importRunId" TEXT,

    CONSTRAINT "ApprovedProductEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ApprovedProductEvent_clientId_at_idx" ON "ApprovedProductEvent"("clientId", "at" DESC);
CREATE INDEX "ApprovedProductEvent_productId_idx" ON "ApprovedProductEvent"("productId");
CREATE INDEX "ApprovedProductEvent_byStaffId_idx" ON "ApprovedProductEvent"("byStaffId");
CREATE INDEX "ApprovedProductEvent_sessionId_idx" ON "ApprovedProductEvent"("sessionId");
CREATE INDEX "ApprovedProductEvent_importRunId_idx" ON "ApprovedProductEvent"("importRunId");
CREATE INDEX "AddressVersion_sessionId_idx" ON "AddressVersion"("sessionId");
CREATE INDEX "OrderEvent_sessionId_idx" ON "OrderEvent"("sessionId");
CREATE INDEX "ImportRun_sessionId_idx" ON "ImportRun"("sessionId");

-- AddForeignKey
ALTER TABLE "ApprovedProductEvent" ADD CONSTRAINT "ApprovedProductEvent_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ApprovedProductEvent" ADD CONSTRAINT "ApprovedProductEvent_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApprovedProductEvent" ADD CONSTRAINT "ApprovedProductEvent_byStaffId_fkey" FOREIGN KEY ("byStaffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApprovedProductEvent" ADD CONSTRAINT "ApprovedProductEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ApprovedProductEvent" ADD CONSTRAINT "ApprovedProductEvent_importRunId_fkey" FOREIGN KEY ("importRunId") REFERENCES "ImportRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AddressVersion" ADD CONSTRAINT "AddressVersion_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ImportRun" ADD CONSTRAINT "ImportRun_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;
