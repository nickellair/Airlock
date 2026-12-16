# The invoice number is removed, and Mark as delivered is one click

**Date:** 14 Dec 2026

## Summary

The invoice number goes, following the shipment number that went on 10 Dec (D1). Marking an
order delivered then asks for nothing, and becomes one click (D2). Invoice numbers already
typed are deleted (D3), but the database keeps an empty place for them in case they come back
(D4).

## Decisions

### D1 · The invoice number is removed from the product
- **Before:** D2 of [the 27 Nov entry](2026-11-27-reference-numbers-credit-limit-and-roles.md)
  required an invoice number to mark an order delivered, and D1 of
  [the 10 Dec entry](2026-12-10-three-order-statuses.md) kept that.
- **Decision:** no step asks for an invoice number, and it no longer appears in the order
  panel, the order book's search, the command palette, the Orders import or the exports.
  Staff find an order by its reference or SO number. An older import sheet with an "Invoice
  number" column is accepted and the column ignored. This supersedes D2 of 27 Nov, D3 of
  27 Nov (which now applies to the SO number only), and the invoice part of D1 of 10 Dec.
  Picklist numbers stay out of the product (D6 of
  [9 Sep](2026-09-09-initial-scope.md)). The Acme Assistant still never talks about invoice
  numbers.
- **Status:** ✅ Agreed

### D2 · Mark as delivered is one click
- **Decision:** on an Acknowledged order, **Mark as delivered** in the order book's Next step
  column and in the order panel moves the order to Delivered at once, with no confirmation,
  and the client gets the usual Delivered notification. Acknowledge order still opens its
  dialog, because it asks for the SO number.
- **Status:** ✅ Agreed

### D3 · Invoice numbers already stored are deleted
- **Decision:** the migration clears every order's invoice number and deletes every "Invoice
  number set to …" line from order histories. No copy is kept, and this cannot be undone. It
  also stops those lines reaching the customer app inside an order's history, which D4 of
  27 Nov never intended.
- **Status:** ✅ Agreed

### D4 · The database keeps an empty invoice number column
- **Decision:** the order table keeps its invoice number column, empty, and nothing in the
  API, the admin panel, the customer app or the assistant reads or writes it.
- **Why:** bringing the invoice number back is then a product change, not a database one.
- **Status:** ✅ Agreed
