# Address, not branch, is the product's term

**Date:** 26 Oct 2026

## Summary

A delivery address is called an **address** everywhere the product speaks. "Branch" was
being used as a second name for the same record, which put two words for one thing on the
same screens. It survives only where it is the distributor's own word, or where it means a
physical outlet.

## Decisions

### D1 · "Address" names the record in all product copy
- **Need:** a branch is an address, and two names for one term confuse people.
- **Decision:** every user-visible string that names the record says *address*. Changed: the
  Clients list column (Branches to Addresses), the Branch column on all three order tables,
  "Add branch" to "Add address", the empty state and hint on a client's Addresses tab, the
  new-client wizard's per-address legend, remove button and review line, the "Branch added"
  confirmation, two validation messages in `@app/contracts`, three API rejections the admin
  shows verbatim, and the import preview's change label.
- **Status:** ✅ Agreed

### D2 · "Branch" stays where it is the distributor's word, not ours
- **Decision:** two uses are deliberately untouched.
  - **Spreadsheet columns.** The addresses importer accepts `Label`, `Branch` and
    `Branch name` as headers for the same field, because that is what distributors' own
    files say. The orders export writes a `Branch` column for the same reason. Renaming
    either would stop recognising files people already have, or hand them a sheet whose
    columns moved.
  - **The physical place.** "One per branch or kitchen" and "wrong branch deliveries" mean a
    real outlet, not a row in the database, and branch is the right word there.
- **If these are ever aligned:** *add* `Address` as an accepted import alias rather than
  replacing `Branch`. Additive is safe; a rename is not.
- **Status:** ✅ Agreed

## Open questions

- `branchLabel` in `packages/contracts/src/views.ts` still carries the old name and is read
  by the API's order repository. It is not user-visible, so it was left alone: a rename
  touches the contract, the API and every order table at once. Worth doing on the next
  change that opens those files anyway.
