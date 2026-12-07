-- Client codes become Acme's own customer numbers, exactly as Acme's ERP writes
-- them (7 Dec 2026): GLC-1-0001 rather than C-GLC-1-0001.
--
-- Data only; the schema does not change. Safe on a live database: the "C-"
-- prefix was added by us to every code, so removing it cannot produce a code
-- another client already holds. Client ids are untouched, so every order,
-- address, price and favourite stays attached to the same client.
--
-- The two pilot clients get test codes in Acme's format, kept clear of Acme's
-- real numbers. A code that still does not fit the format afterwards (C180,
-- C276, GBD-X101, GBD-X102 in the October export) is left as Acme wrote it and
-- keeps working; staff are asked for a valid code the next time they save
-- that client's details.

UPDATE "Client" SET "code" = 'TST-B-0001' WHERE "code" = 'C-CPK-001';
UPDATE "Client" SET "code" = 'TST-B-0002' WHERE "code" = 'C-SFB-001';
UPDATE "Client" SET "code" = substring("code" FROM 3) WHERE "code" LIKE 'C-%';
