-- Shipment and invoice numbers (decision log, 27 Nov 2026 D1 to D3).
--
-- Safe to add: both columns are nullable and have no backfill. Orders that
-- were dispatched or delivered before this migration simply carry no number,
-- which the panel shows as a blank row staff can fill in. New orders cannot
-- reach those statuses without one. Each is unique, as the SO number is, so a
-- number typed on two orders is refused rather than silently shared.
--
-- The two enum values let a correction of either number be recorded as its
-- own kind of history entry, as an SO number correction already is.

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrderEventKind" ADD VALUE 'shipmentNumber';
ALTER TYPE "OrderEventKind" ADD VALUE 'invoiceNumber';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "invoiceNumber" TEXT,
ADD COLUMN     "shipmentNumber" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Order_shipmentNumber_key" ON "Order"("shipmentNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Order_invoiceNumber_key" ON "Order"("invoiceNumber");

