-- Orders have three statuses: Placed, Acknowledged, Delivered (decision log,
-- 10 Dec 2026). Dispatched is removed from the order status and from the
-- notification kinds.
--
-- Safe on a live database, and every step is in this one file so nothing can
-- run the type swap below without the data having moved first: Postgres
-- cannot drop a value from an enum, so each type is rebuilt without it, and
-- that fails if any row still holds the value.
--
-- 1. Every order in Dispatched goes back to Acknowledged (D3), with a line in
--    its history saying why, so staff reading the order see what happened
--    rather than an order that seems to have gone backwards on its own. No
--    notification is queued for the move: the client is not told (D3).
--    Staff then mark the order delivered as normal, which asks for the
--    invoice number. A shipment number already on the order is kept (D2).
--
-- 2. Every "On its way" notification row is deleted (D4). One still pending
--    would otherwise be sent after the deploy for an order that is now back
--    at Acknowledged, and there is no kind left to hold the rows that were
--    sent. The status events they announced stay in each order's history.

-- One transaction, so a failure anywhere leaves the database as it was.
BEGIN;

INSERT INTO "OrderEvent" ("id", "orderId", "at", "byName", "action", "kind")
SELECT gen_random_uuid()::text, "id", now(), 'airlock',
       'Moved back to Acknowledged: Acme no longer uses the Dispatched status', 'status'
FROM "Order"
WHERE "status" = 'dispatched';

UPDATE "Order" SET "status" = 'acknowledged', "updatedAt" = now()
WHERE "status" = 'dispatched';

DELETE FROM "OrderNotification" WHERE "kind" = 'dispatched';

-- AlterEnum
CREATE TYPE "OrderNotificationKind_new" AS ENUM ('placed', 'acknowledged', 'revised', 'delivered');
ALTER TABLE "OrderNotification" ALTER COLUMN "kind" TYPE "OrderNotificationKind_new" USING ("kind"::text::"OrderNotificationKind_new");
ALTER TYPE "OrderNotificationKind" RENAME TO "OrderNotificationKind_old";
ALTER TYPE "OrderNotificationKind_new" RENAME TO "OrderNotificationKind";
DROP TYPE "public"."OrderNotificationKind_old";

-- AlterEnum
CREATE TYPE "OrderStatus_new" AS ENUM ('placed', 'acknowledged', 'delivered');
ALTER TABLE "public"."Order" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Order" ALTER COLUMN "status" TYPE "OrderStatus_new" USING ("status"::text::"OrderStatus_new");
ALTER TYPE "OrderStatus" RENAME TO "OrderStatus_old";
ALTER TYPE "OrderStatus_new" RENAME TO "OrderStatus";
DROP TYPE "public"."OrderStatus_old";
ALTER TABLE "Order" ALTER COLUMN "status" SET DEFAULT 'placed';

COMMIT;
