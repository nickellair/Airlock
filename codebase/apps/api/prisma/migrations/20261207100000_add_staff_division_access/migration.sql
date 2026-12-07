-- Division access for staff (7 Dec 2026): which divisions of the catalogue
-- each person may see, edit, import and approve.
--
-- Safe on a live database. Both columns are added with defaults, and the
-- default of allDivisions is true, so every existing account keeps exactly
-- the access it had: the whole catalogue. Nobody is restricted until an
-- Administrator turns All divisions off for them.

-- AlterTable
ALTER TABLE "Staff" ADD COLUMN     "allDivisions" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "divisions" TEXT[] DEFAULT ARRAY[]::TEXT[];
