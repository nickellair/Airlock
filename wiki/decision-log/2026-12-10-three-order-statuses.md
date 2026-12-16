# Orders have three statuses: Placed, Acknowledged, Delivered

**Date:** 10 Dec 2026

## Summary

Dispatched is dropped from the order's life. An order is now **Placed, Acknowledged,
Delivered** (D1). The shipment number is removed from the product (D2), orders sitting in
Dispatched go back to Acknowledged (D3), and the "On its way" notification goes (D4).

## Decisions

### D1 · Three statuses, not four
- **Before:** Placed, Acknowledged, Dispatched, Delivered.
- **Decision:** Dispatched is removed everywhere: the admin panel, the customer app, the API,
  imports and exports. Acknowledged moves straight to Delivered with **Mark as delivered**.
  Acknowledging still asks for the SO number and is still where an order is revised. This
  supersedes D5 of [the 8 Nov entry](2026-11-08-order-revision.md) ("Four order statuses
  stand").
- **Status:** ✅ Agreed. At the time Mark as delivered still asked for the invoice number;
  since 14 Dec 2026 D2 it asks for nothing.

### D2 · The shipment number is removed
- **Decision:** the shipment number is removed from the product entirely. No step asks for
  one, and it no longer appears in the order panel, search, the Orders import or the
  exports. Shipment numbers already stored on orders, and their correction history, are
  deleted by the migration. An older import sheet with a "Shipment number" column is
  accepted and the column ignored. This supersedes D1 of
  [the 27 Nov entry](2026-11-27-reference-numbers-credit-limit-and-roles.md).
- **Why:** it was only asked for at the Dispatched step, which no longer exists.
- **Status:** ✅ Agreed

### D3 · Orders in Dispatched go back to Acknowledged, without a notification
- **Decision:** the migration moves every order in Dispatched back to Acknowledged, and its
  history gains a line saying why. Staff then mark it delivered as normal, which sends the
  usual Delivered notification. Nothing is treated as delivered that was not. Clients are not
  notified of the move back.
- **Status:** ✅ Agreed

### D4 · The "On its way" notification is dropped
- **Decision:** clients are notified when an order is placed, acknowledged (or acknowledged
  with changes) and delivered. This supersedes the "dispatched" part of D2 in
  [the push notification entry](2026-11-26-order-push-notifications.md). Any "On its way"
  notification still queued when the migration runs is not sent.
- **Status:** ✅ Agreed

### D5 · The Next step column follows
- **Decision:** the order book's Next step column (D5 of
  [the 27 Nov entry](2026-11-27-reference-numbers-credit-limit-and-roles.md)) offers
  Acknowledge order on a Placed row and Mark as delivered on an Acknowledged row.
- **Status:** ✅ Agreed

## Open questions

- An installed app built before this change shows an empty Dispatched step in an order's
  timeline until it is updated. The API and admin must be deployed before any customer app
  that knows only three statuses.
