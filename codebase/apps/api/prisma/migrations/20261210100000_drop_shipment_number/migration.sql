-- The shipment number is removed from the product (decision log, 10 Dec 2026
-- D2). It was asked for at the Dispatched step, which the previous migration
-- removed, and Acme no longer needs it.
--
-- This deletes data. Every stored shipment number goes with the column, and
-- so does every history line recording a correction to one ("Shipment number
-- set to ..."): those rows have a kind that no longer exists, and keeping
-- them would mean keeping the field in the contract to read them. The status
-- lines in each order's history are untouched.
--
-- One transaction, so a failure anywhere leaves the database as it was.
BEGIN;

DELETE FROM "OrderEvent" WHERE "kind" = 'shipmentNumber';

-- AlterEnum
CREATE TYPE "OrderEventKind_new" AS ENUM ('placed', 'status', 'soNumber', 'invoiceNumber', 'revised');
ALTER TABLE "public"."OrderEvent" ALTER COLUMN "kind" DROP DEFAULT;
ALTER TABLE "OrderEvent" ALTER COLUMN "kind" TYPE "OrderEventKind_new" USING ("kind"::text::"OrderEventKind_new");
ALTER TYPE "OrderEventKind" RENAME TO "OrderEventKind_old";
ALTER TYPE "OrderEventKind_new" RENAME TO "OrderEventKind";
DROP TYPE "public"."OrderEventKind_old";
ALTER TABLE "OrderEvent" ALTER COLUMN "kind" SET DEFAULT 'status';

-- DropIndex
DROP INDEX "Order_shipmentNumber_key";

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "shipmentNumber";


COMMIT;
