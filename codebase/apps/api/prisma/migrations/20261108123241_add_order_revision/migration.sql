-- CreateEnum
CREATE TYPE "OrderEventKind" AS ENUM ('placed', 'status', 'soNumber', 'revised');

-- AlterTable
ALTER TABLE "OrderEvent" ADD COLUMN     "detail" JSONB,
ADD COLUMN     "kind" "OrderEventKind" NOT NULL DEFAULT 'status';

-- AlterTable
ALTER TABLE "OrderLine" ADD COLUMN     "withdrawnAt" TIMESTAMPTZ(6);

-- Backfill the kind of every event written before the column existed.
--
-- The default of 'status' is right for the great majority, but two kinds are
-- recoverable from the prose and both matter: the customer app's timeline
-- finds the event for a step by kind, so a 'Placed' row left as 'status' would
-- leave the first step on every historical order undated.
UPDATE "OrderEvent" SET "kind" = 'placed' WHERE "action" = 'Placed';
UPDATE "OrderEvent" SET "kind" = 'soNumber' WHERE "action" LIKE 'SO number set to %';
