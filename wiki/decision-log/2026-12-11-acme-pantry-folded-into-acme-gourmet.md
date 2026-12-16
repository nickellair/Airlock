# Acme Pantry is no longer a division; its products move to Acme Gourmet

**Date:** 11 Dec 2026

## Summary

The food pack has two divisions, Acme Frozen and Acme Gourmet. Every product filed under Acme
Pantry moves to Acme Gourmet (D1), staff limited to Acme Pantry get Acme Gourmet instead (D2),
and nothing else about a product, a client's range or an order changes (D3). Product data may
carry a Division column (D4), and a product keeps the brand its data gives it (D5). This
completes D1 of [the 9 Sep entry](2026-09-09-initial-scope.md).

## Decisions

### D1 · Acme Pantry's products move to Acme Gourmet
- **Before:** three divisions, Acme Frozen, Acme Gourmet and Acme Pantry.
- **Decision:** every product filed under Acme Pantry is filed under Acme Gourmet instead, by
  a database migration. Acme Pantry then disappears from the admin panel's division tabs, the
  dashboard, the staff division switches and the app's Shop by division row, because each
  lists the divisions its products carry.
- **Why move rather than remove:** clients keep their ranges. Removing the products would
  have emptied ranges that people order from.
- **Status:** ✅ Agreed

### D2 · Staff limited to Acme Pantry get Acme Gourmet
- **Decision:** a staff member whose division access named Acme Pantry has Acme Gourmet in its
  place, so they keep every product they had. Someone who had Acme Pantry but not Acme
  Gourmet also gains the products that were already Acme Gourmet: with two divisions, that is
  the nearest access there is.
- **Status:** ✅ Agreed

### D3 · Nothing else changes
- **Decision:** prices, client ranges, product codes, photos and brands stay as they are.
  Orders are untouched: an order line keeps its own copy of the item and never recorded a
  division. A Products import that still says "Acme Pantry" is held back as an unknown
  division once no product carries it.
- **Status:** ✅ Agreed

### D4 · Product data can carry a Division column
- **Before:** product sheets had no division, so division was inferred from product codes.
- **Decision:** the seed reads a Division column when a sheet has one, including the spellings
  ACMEFROZEN and ACMEGOURMET. A row without a division, and every row of a sheet without the
  column, is Acme Gourmet.
- **Status:** ✅ Agreed
- **Note:** in the admin panel, a Products import holds back a row whose division no product
  carries yet, as "Unknown division". When a division has no products yet, staff add one
  product in it by hand (the product form accepts a new division name), and the import then
  accepts the rest. The import matches a division ignoring case but not spacing, so it must
  be spelled "Acme Frozen".

### D5 · Brands stay as the product data gives them
- **Decision:** a former Pantry product keeps the brand its data gives, such as EVEREST, and
  one without a brand keeps none. Pantry does not become the brand on every former Pantry
  product.
- **Status:** ✅ Agreed
