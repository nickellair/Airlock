# Address, not branch, is the product's term

**Date:** 26 Oct 2026 · **With:** internal (design) · **Channel:** internal

## Summary

A delivery address is called an **address** everywhere the product speaks. "Branch" was
being used as a second name for the same record, which left two words for one thing in
the same screens. It survives only where it is Acme's word rather than ours.

This came out of the admin UI polish pass. It aligns the UI with the wiki rather than
overriding it: [Core concepts](../product/02-core-concepts.md) already heads the section
"Delivery address (branch)" and says a client has "many delivery addresses, one per branch
or kitchen" — address was always the record, branch always the place it stands for.

## Decisions

### D1 · "Address" names the record in all product copy
- **Wiki:** `product/02-core-concepts.md` §Delivery address (branch) — the entity is a
  delivery address; "branch" is the gloss.
- **Design said:** "A branch is an address, having 2 definitions for a term creates
  confusion."
- **Decision:** every user-visible string that names the record says *address*. Changed:
  the Clients list column (Branches → Addresses), the Branch column on all three order
  tables, "Add branch" → "Add address", the empty state and hint on a client's Addresses
  tab, the new-client wizard's per-address legend, remove button and review line, the
  "Branch added" confirmation, two validation messages in `@app/contracts`, three API
  rejections the admin shows verbatim, and the import preview's change label.
- **Status:** ✅ Agreed

### D2 · "Branch" stays where it is Acme's word, not ours
- **Decision:** two uses are deliberately untouched.
  - **Acme's spreadsheet columns.** The addresses importer accepts `Label`, `Branch` and
    `Branch name` as headers for the same field, because that is what Acme's own files say.
    The orders export writes a `Branch` column for the same reason. Renaming either would
    stop recognising files Acme already sends, or hand them a sheet whose columns moved.
  - **The physical place.** "One per branch or kitchen", "wrong branch deliveries" — here
    branch means a real outlet, not a row in our database, and it is the right word.
- **If these are ever aligned:** *add* `Address` as an accepted import alias rather than
  replacing `Branch`. Additive is safe; a rename is not.
- **Status:** ✅ Agreed

## Open questions

- `branchLabel` in `packages/contracts/src/views.ts` still carries the old name, and is
  read by the API's order repository. It is not user-visible, so it was left alone — a
  rename touches the contract, the API and every order table at once. Worth doing on the
  next change that opens those files anyway.

## Next steps

- Update the wiki pages that use *branch* as the **name of the record**, leaving the ones
  that mean a physical place:
  - `product/04-admin-panel.md` — the order table columns (§Orders, §Dashboard recent
    orders) and the imports table row for Delivery addresses ("Adds or updates branches").
  - `product/03-customer-app.md` — "Delivery branch", and "date · number of items · branch".
  - `product/05-ai-assistant.md` — "asks which branch", "items, branch and …", "pick a
    branch".
  - `product/02-core-concepts.md` — keep the heading's gloss and "one per branch or
    kitchen"; both are correct under D2.
  - `product/01-overview.md` — "wrong branch deliveries" is the physical sense. Leave it.
- Mark this **📝 Wiki updated** once those edits land.
