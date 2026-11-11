-- Acme's own ship-to code, kept beside the label rather than replacing it.
--
-- Both columns are nullable, so this is additive against a populated table:
-- every existing address keeps its label and gains an empty code, which is
-- the truth for all but a handful of them.
--
-- Nothing is backfilled in SQL, and nothing needs to be. The code comes from
-- the Code column of Acme's ship-to export, which the fixtures now carry, and
-- the seed upserts an address on (clientId, label). Labels are untouched by
-- this change, so a re-seed fills the code in on the rows that already exist
-- rather than inserting beside them.

-- AlterTable
ALTER TABLE "Address" ADD COLUMN "code" TEXT;

-- AlterTable
ALTER TABLE "AddressVersion" ADD COLUMN "code" TEXT;
