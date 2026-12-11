# Orders have three statuses: Placed, Acknowledged, Delivered

**Date:** 10 Dec 2026 · **With:** Acme Foods, relayed by the project lead · **Channel:** Acme's request on 2 Dec; the details below settled on 10 Dec

## Summary

Acme dropped Dispatched from the order's life. An order is now **Placed → Acknowledged →
Delivered** (D1). The shipment number is removed from the product (D2), orders sitting in
Dispatched go back to Acknowledged (D3), and the "On its way" notification goes (D4).

## Decisions

### D1 · Three statuses, not four
- **Proposal:** §2.7: Placed, Acknowledged, Dispatched, Delivered.
- **Acme said:** the order goes Placed, Acknowledged, Delivered.
- **Decision:** Dispatched is removed everywhere: the admin panel, the customer app, the
  API, imports and exports. Acknowledged moves straight to Delivered with **Mark as
  delivered**, which still asks for the invoice number. Acknowledging still asks for the
  SO number and is still where an order is revised. This supersedes D5 of
  [the 8 Nov entry](2026-11-08-order-revision.md) ("Four order statuses stand").
- **Status:** ✅ Agreed · 📝 Wiki updated
- **Wiki to update:** `product/02-core-concepts.md` (order journey), `product/03-customer-app.md`,
  `product/04-admin-panel.md` (Orders), `product/06-look-and-feel.md` (status colours),
  the in-app help page `order-management.mdx`

### D2 · The shipment number is removed
- **Acme said:** nothing directly; the shipment number was asked for at the Dispatched step,
  and the project lead decided it is no longer required at all.
- **Decision:** the shipment number is removed from the product entirely. No step asks for
  one, and it no longer appears in the order panel, search, the Orders import or the
  exports. Shipment numbers already stored on orders, and their correction history, are
  deleted when this is deployed. An older import sheet with a "Shipment number" column is
  accepted and the column ignored. This supersedes D1 of
  [the 27 Nov entry](2026-11-27-reference-numbers-credit-limit-and-roles.md), and D3 and
  D4 of that entry now apply to the invoice number only.
- **Status:** ✅ Agreed · 📝 Wiki updated
- **Wiki to update:** `product/02-core-concepts.md` (reference numbers), `order-management.mdx`

### D3 · Orders in Dispatched go back to Acknowledged, without a notification
- **Decision:** when this is deployed, every order in Dispatched becomes Acknowledged,
  and its history gains a line saying why. Staff then mark it delivered as normal, which
  asks for the invoice number and sends the usual Delivered notification. Nothing is
  treated as delivered that was not. Clients are not notified of the move back.
- **Status:** ✅ Agreed

### D4 · The "On its way" notification is dropped
- **Decision:** clients are notified when an order is placed, acknowledged (or
  acknowledged with changes) and delivered. This supersedes the "dispatched" part of D2 in
  [the push notification entry](2026-11-26-order-push-notifications.md). Any "On its way"
  notification still waiting to be sent when this is deployed is not sent.
- **Status:** ✅ Agreed

### D5 · The Next step column follows
- **Decision:** the order book's Next step column (D5 of
  [the 27 Nov entry](2026-11-27-reference-numbers-credit-limit-and-roles.md)) offers
  Acknowledge order on a Placed row and Mark as delivered on an Acknowledged row. This is
  the "Mark as delivered from the table" Acme first asked for on 27 Nov, now one step.
- **Status:** ✅ Agreed

## Open questions

- None.

## Next steps

- Deploy the API and admin together, before any customer app update that knows only three
  statuses.
- Phones on the Android beta: confirm whether the build can take an over-the-air update.
  Until it has the new app, a phone shows an empty Dispatched step in an order's timeline.
