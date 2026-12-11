-- Acme Pantry is no longer a division, and its products move to Acme Gourmet
-- (decision log, 11 Dec 2026). A division is plain text on each product, so
-- there is no schema change here, only data.
--
-- Products: every one filed under Acme Pantry, in any spelling the API accepted,
-- is filed under Acme Gourmet instead. Nothing else about a product changes,
-- so clients keep the same products at the same prices. Order lines store no
-- division, so placed orders are untouched.
--
-- Staff: someone limited to named divisions who had Acme Pantry keeps the same
-- products by having Acme Gourmet instead. They also gain the lines that were
-- Acme Gourmet already, which is the nearest access the two divisions allow.
-- DISTINCT drops the duplicate for anyone who already had both.
--
-- One transaction, so a failure anywhere leaves the database as it was.
BEGIN;

UPDATE "Product"
SET "division" = 'Acme Gourmet'
WHERE lower(regexp_replace("division", '\s+', ' ', 'g')) = 'acme pantry';

UPDATE "Staff"
SET "divisions" = ARRAY(
  SELECT DISTINCT CASE
    WHEN lower(regexp_replace(d, '\s+', ' ', 'g')) = 'acme pantry' THEN 'Acme Gourmet'
    ELSE d
  END
  FROM unnest("divisions") AS d
)
WHERE EXISTS (
  SELECT 1 FROM unnest("divisions") AS d
  WHERE lower(regexp_replace(d, '\s+', ' ', 'g')) = 'acme pantry'
);

COMMIT;
