-- Client credit limit (decision log, 27 Nov 2026 D7).
--
-- Safe to add: nullable, no backfill, no index. Null means Acme has not set a
-- limit, which is every existing client until an Administrator types one.
-- Stored in fils like every other amount. Shown to the client in their app
-- and never enforced by the app, which holds no balance to enforce it against.

-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "creditLimitFils" INTEGER;

