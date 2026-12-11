# Acme Pantry is no longer a division; its products move to Acme Gourmet

**Date:** 11 Dec 2026 · **With:** Acme Foods, relayed by the project lead · **Channel:** Acme's message that there will be no Acme Pantry division, then Acme's answers to the questions it raised

## Summary

Acme has two divisions, Acme Frozen and Acme Gourmet. Every product filed under Acme Pantry moves to
Acme Gourmet (D1), staff limited to Acme Pantry get Acme Gourmet instead (D2), and nothing else
about a product, a client's range or an order changes (D3). Acme will add a Division column
to its product export (D4), and a product keeps the brand Acme's export gives it (D5). This
settles D1 of
[the 9 Sep entry](2026-09-09-acme-remarks-on-proposal.md), which asked for Acme Pantry to be
removed.

## Decisions

### D1 · Acme Pantry's products move to Acme Gourmet

- **Proposal:** §2.3: divisions Acme Frozen, Acme Gourmet, Acme Pantry.
- **Acme said:** there will be no Acme Pantry division.
- **Decision:** every product filed under Acme Pantry is filed under Acme Gourmet instead, by a
  database migration when this is deployed. Acme Pantry then disappears from the admin
  panel's division tabs, the dashboard, the staff division switches and the app's Shop
  by division row, because each lists the divisions its products carry. The project lead
  chose to move the products rather than remove them, so clients keep their ranges.
- **Status:** ✅ Agreed · 📝 Wiki updated
- **Wiki to update:** `product/01-overview.md`, `product/03-customer-app.md`,
  `product/04-admin-panel.md`

### D2 · Staff limited to Acme Pantry get Acme Gourmet

- **Decision:** a staff member whose division access named Acme Pantry has Acme Gourmet in its
  place, so they keep every product they had. Someone who had Acme Pantry but not Acme Gourmet
  also gains the products that were already Acme Gourmet: with two divisions, that is the
  nearest access there is.
- **Status:** ✅ Agreed

### D3 · Nothing else changes

- **Decision:** prices, client ranges, product codes, photos and brands stay as they are.
  Orders are untouched: an order line keeps its own copy of the item and never recorded
  a division. A Products import that still says "Acme Pantry" is held back as an unknown
  division once no product carries it.
- **Status:** ✅ Agreed

### D4 · Acme's product export gets a Division column

- **Proposal:** none. Acme's exports had no division, so which products were Acme Pantry was
  inferred from product codes.
- **Acme said:** it will add a Division column to its export sheets.
- **Decision:** the seed reads the column when a sheet has one, including Acme's own
  spellings ACMEFROZEN and ACMEGOURMET. A row without a division, and every row of a sheet
  without the column, is Acme Gourmet, which is true of every line Acme has sent so far.
- **Status:** ✅ Agreed
- **Note:** in the admin panel, a Products import holds back a row whose division no
  product carries yet, as "Unknown division". There is no Acme Frozen product yet, so before
  the first import of frozen lines, staff add one Acme Frozen product by hand (the product
  form accepts a new division name), and the import then accepts the rest. The import
  matches a division ignoring case but not spacing, so it must be spelled "Acme Frozen".

### D5 · Brands stay as Acme's export gives them

- **Acme said:** Pantry does not need to be the brand on every former Pantry product; keep the
  brand the export already gives, such as EVEREST.
- **Decision:** unchanged from today. A product keeps the brand in Acme's export, and one
  without a brand keeps none.
- **Status:** ✅ Agreed

## Open questions

None.
