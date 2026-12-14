# The invoice number is removed, and Mark as delivered is one click

**Date:** 14 Dec 2026 · **With:** Acme Foods, relayed by the project lead · **Channel:** not recorded

## Summary

Acme asked for the invoice number and the shipment number to be removed. The shipment number
already went on 10 Dec, so this entry removes the invoice number (D1). Marking an order
delivered then asks for nothing, and becomes one click (D2). Invoice numbers already typed
are deleted (D3), but the database keeps an empty place for them, because Acme may want them
back (D4).

## Decisions

### D1 · The invoice number is removed from the product

- **Before:** D2 of [the 27 Nov entry](2026-11-27-reference-numbers-credit-limit-and-roles.md)
  required an invoice number to mark an order delivered, and D1 of
  [the 10 Dec entry](2026-12-10-three-order-statuses.md) kept that.
- **Acme said:** remove the invoice number and the shipment number.
- **Decision:** no step asks for an invoice number, and it no longer appears in the order
  panel, the order book's search, the command palette, the Orders import or the exports.
  Staff find an order by its reference or SO number. An older import sheet with an
  "Invoice number" column is accepted and the column ignored. This supersedes D2 of
  27 Nov, D3 of 27 Nov (which now applies to the SO number only), and the invoice part of
  D1 of 10 Dec. Picklist numbers stay out of the product (D6 of
  [9 Sep](2026-09-09-acme-remarks-on-proposal.md)). The Acme Assistant still never talks about
  invoice numbers.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/02-core-concepts.md` (reference numbers),
  `product/04-admin-panel.md` (Orders, imports), the in-app help page `order-management.mdx`

### D2 · Mark as delivered is one click

- **Acme said:** one click, with no confirmation.
- **Decision:** on an Acknowledged order, **Mark as delivered** in the order book's Next
  step column and in the order panel moves the order to Delivered at once, and the client
  gets the usual Delivered notification. Acknowledge order still opens its dialog, because
  it asks for the SO number. This is the one-click "Mark as delivered" Acme first asked for in
  D5 of 27 Nov.
- **Status:** ✅ Agreed

### D3 · Invoice numbers already stored are deleted

- **Acme said:** delete them, and delete the history lines that recorded them. No copy is
  wanted first.
- **Decision:** when this is deployed, every order's invoice number is cleared, and every
  "Invoice number set to …" line is deleted from order histories. This cannot be undone.
  It also ends those lines reaching the customer app inside an order's history, which D4 of
  27 Nov never intended.
- **Status:** ✅ Agreed

### D4 · The database keeps an empty invoice number column

- **Acme said:** keep it in the database, hidden; it might come back later.
- **Decision:** the order table keeps its invoice number column, empty, and nothing in
  the API, the admin panel, the customer app or the assistant reads or writes it.
  Bringing the invoice number back is then a product change, not a database one.
- **Status:** ✅ Agreed

## Open questions

- None.

## Next steps

- Deploy the API and admin together. No customer app update is needed: the app never
  showed the invoice number.
