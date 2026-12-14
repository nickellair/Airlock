-- The invoice number is removed from the product (decision log, 14 Dec 2026
-- D1). Delivering an order no longer asks for one.
--
-- This deletes data, as Acme asked (D3). Every stored invoice number is cleared,
-- and every history line recording a correction to one ("Invoice number set
-- to ...") is deleted. Those lines were also reaching the customer app inside
-- an order's history, which 27 Nov 2026 D4 never meant. The status lines in
-- each order's history are untouched.
--
-- The column and its unique index stay, empty, because Acme may want the
-- invoice number back (D4). The event kind goes: nothing can write it, and
-- adding it back is one ALTER TYPE.
--
-- One transaction, so a failure anywhere leaves the database as it was.
BEGIN;

UPDATE "Order" SET "invoiceNumber" = NULL WHERE "invoiceNumber" IS NOT NULL;

DELETE FROM "OrderEvent" WHERE "kind" = 'invoiceNumber';

-- AlterEnum
CREATE TYPE "OrderEventKind_new" AS ENUM ('placed', 'status', 'soNumber', 'revised');
ALTER TABLE "public"."OrderEvent" ALTER COLUMN "kind" DROP DEFAULT;
ALTER TABLE "OrderEvent" ALTER COLUMN "kind" TYPE "OrderEventKind_new" USING ("kind"::text::"OrderEventKind_new");
ALTER TYPE "OrderEventKind" RENAME TO "OrderEventKind_old";
ALTER TYPE "OrderEventKind_new" RENAME TO "OrderEventKind";
DROP TYPE "public"."OrderEventKind_old";
ALTER TABLE "OrderEvent" ALTER COLUMN "kind" SET DEFAULT 'status';

COMMIT;
