# Staff can reduce an order while acknowledging it, and the client is told

**Date:** 8 Nov 2026

## Summary

Until now an order could not change after it was placed. The only writes it accepted were
its status and its SO number, so a warehouse shortfall had nowhere to go: it was handled
off-system and the client found out at delivery, if at all.

This adds one capability and keeps it deliberately small. While acknowledging a **Placed**
order, staff may reduce a line's quantity or take a line off. Nothing else. Every revision is
recorded with who made it, when, and the before and after of each line and of the order's
total, and the client's app shows them the change without anyone having to send anything.

The product had no vocabulary for this before. Stock management is out of scope
([Overview](../product/01-overview.md)), so "unavailable" had never been something the
product could say. The terms below are new rather than aligned with an existing page.

## Decisions

### D1 · A revision may only reduce
- **Decision:** a revision can lower a quantity or withdraw a line. It cannot raise a
  quantity, add a line, substitute a product, or change a price.
- **Why:** anything that increases what a client owes is a new offer and needs their
  consent, which this product has no way to collect. A reduction is information: the client
  can be told rather than asked. That is also what lets the client's app state the change
  plainly instead of asking them to approve it.
- **Status:** ✅ Agreed

### D2 · Revising and acknowledging are one action
- **Decision:** the change rides on the existing "Acknowledge order" step. One button, one
  transaction, one history entry. There is no separate "edit order" route and no way to
  revise an order at any other status.
- **Why:** two steps would leave a window in which the client's app shows an order still
  waiting for the distributor whose contents have already moved, which is exactly the
  surprise the feature exists to prevent. Restricting it to *Placed* follows from the same
  thing: once a client has been told the order was accepted, changing it again is a phone
  call, not a form.
- **Status:** ✅ Agreed

### D3 · An order cannot be emptied
- **Decision:** withdrawing the last standing line is refused. If nothing is available, the
  order is left alone and staff call the client.
- **Why:** there is no cancelled or rejected status, so an emptied order would have nowhere
  to go and would sit in the book forever. The contract enforces it independently: an order
  with no lines does not parse.
- **Open:** a way to cancel an order outright. That is a status question, not a revision
  one, and it is not answered here.
- **Status:** ✅ Agreed, with the open question noted

### D4 · The minimum order value is not re-checked on a revision
- **Decision:** reducing an order below the MOV is allowed. The MOV gates a client placing an
  order; it does not gate staff reducing one.
- **Why:** the shortfall is the distributor's, and blocking staff on their own minimum would
  leave the order impossible to acknowledge. The 13 Nov 2026 entry
  ([assistant scope](2026-11-13-assistant-scope.md), D4) later confirmed that the MOV gates
  placement only, which is consistent with this.
- **Status:** ✅ Agreed

### D5 · Four order statuses stand
- **Decision:** the order flow keeps **Placed, Acknowledged, Dispatched, Delivered**. The
  9 Sep 2026 proposal to collapse it to Placed and Delivered
  ([initial scope](2026-09-09-initial-scope.md), D7) is settled against.
- **Why:** this feature hangs off the Acknowledged step specifically. Acknowledging is the
  moment staff decide what they can supply, and collapsing the flow would remove the only
  place a revision can live. `order-status.ts` and `order.ts` both carried instructions for
  deleting the two middle steps; those notes go.
- **Status:** ❌ Superseded in part by 10 Dec 2026 D1
  ([three order statuses](2026-12-10-three-order-statuses.md)): Dispatched was removed.
  Acknowledged stands, for the reason given here.

### D6 · The client is told in the app, not by push or email
- **Decision:** the change is surfaced in the customer app only: a full-screen notice once
  per change per device, a marked card in the Orders list, and a permanent account of the
  change on the order itself. No push notification and no email.
- **Why:** the app shipped no `expo-notifications` (see
  [the SDK 58 entry](2026-10-27-expo-sdk-58.md)), push had not been decided, and adding it
  needs a native build rather than Expo Go. The in-app route needs no new dependency.
- **Consequence accepted:** a client who does not open the app is not told. The permanent
  notice on the order is what makes that recoverable.
- **Status:** ✅ Agreed. **Superseded in part by 26 Nov 2026 D1**
  ([push notifications](2026-11-26-order-push-notifications.md)): clients now get push. The
  in-app notices and "no email" stand.

### D7 · Nothing records that the client saw it
- **Decision:** the client makes no write. Whether they have read a change is kept on their
  own device only, and solely to stop the full-screen notice repeating.
- **Why:** the customer side of the API is read-only by design, with placing an order as the
  single sanctioned exception. A second write to record a read would be a poor trade for
  what it buys, because a device-local flag cannot prove anything anyway.
- **Consequence accepted:** staff cannot demonstrate that a client was informed. The audit
  trail covers what staff did, not what the client read.
- **Status:** ✅ Agreed
