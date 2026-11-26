# Acme can reduce an order while acknowledging it, and the client is told

**Date:** 8 Nov 2026 · **With:** internal (product, engineering) · **Channel:** internal

## Summary

Until now an order could not change after it was placed. The only writes it accepted were
its status and its SO number, which meant a shortfall in the warehouse had nowhere to go:
Acme handled it off-system and the client found out at delivery, if at all.

This adds one capability and keeps it deliberately small. While acknowledging a **Placed**
order, Acme may reduce a line's quantity or take a line off. Nothing else. Every revision is
recorded with who made it, when, and the before and after of each line and of the order's
total, and the client's app shows them the change without anyone having to send anything.

Note the wiki had no vocabulary for any of this. [Overview](../product/01-overview.md)
excludes stock management and [the proposal](../proposal.md) excludes inventory, so
"unavailable" had never been a thing the product could say. The terms below are therefore
new rather than aligned with an existing page.

## Decisions

### D1 · A revision may only reduce
- **Decision:** a revision can lower a quantity or withdraw a line. It cannot raise a
  quantity, add a line, substitute a product, or change a price.
- **Why:** anything that increases what a client owes is a new offer and needs their
  consent, which this product has no way to collect. A reduction is information: it can be
  told to them rather than agreed with them. It is also what keeps the client's app able to
  state the change plainly instead of asking them to approve it.
- **Status:** ✅ Agreed

### D2 · Revising and acknowledging are one action
- **Decision:** the change rides on the existing "Acknowledge order" step. One button, one
  transaction, one history entry. There is no separate "edit order" route and no way to
  revise an order at any other status.
- **Why:** two steps would leave a window in which the client's app shows an order still
  waiting for Acme whose contents have already moved, which is the exact surprise the feature
  exists to prevent. Restricting it to *Placed* follows from the same thing: once a client
  has been told Acme accepted the order, changing it again is a phone call, not a form.
- **Status:** ✅ Agreed

### D3 · An order cannot be emptied
- **Decision:** withdrawing the last standing line is refused. If nothing is available, the
  order is left alone and Acme calls the client.
- **Why:** there is no cancelled or rejected status, so an emptied order would have nowhere
  to go and would sit in the book forever. The contract enforces it independently: an order
  with no lines does not parse.
- **Open:** Acme may want a way to cancel an order outright. That is a status question, not a
  revision one, and it is not answered here.
- **Status:** ✅ Agreed, with the open question noted

### D4 · The minimum order value is not re-checked on a revision
- **Decision:** reducing an order below the MOV is allowed. The MOV gates a client placing
  an order; it does not gate Acme reducing one.
- **Why:** the shortfall is Acme's, and blocking Acme on Acme's own minimum would leave the order
  unacknowledgeable. This is an assumption rather than a ruling, because remark D4 in
  [Acme's remarks](2026-09-09-acme-remarks-on-proposal.md) is still open on what the MOV even
  applies to.
- **Status:** ❓ Assumed. Confirm with Acme.

### D5 · Four order statuses stand; remark D7 is closed
- **Decision:** the order flow keeps **Placed → Acknowledged → Dispatched → Delivered**.
  Remark D7 in [Acme's remarks](2026-09-09-acme-remarks-on-proposal.md), which asked to collapse
  it to Placed and Delivered, is settled in favour of the four.
- **Why:** it has sat open since 9 Sep while the whole product was built on four, and this
  feature hangs off the Acknowledged step specifically: acknowledging is the moment Acme
  decides what it can supply, and collapsing the flow would remove the only place a
  revision has to live. `order-status.ts` and `order.ts` both carried instructions for
  deleting the two middle steps; those notes go.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/02-core-concepts.md` (order journey), `product/04-admin-panel.md`

### D6 · The client is told in the app, not by push or email
- **Decision:** the change is surfaced in the customer app only: a full-screen notice once
  per change per device, a marked card in the Orders list, and a permanent account of the
  change on the order itself. No push notification and no email.
- **Why:** the app ships no `expo-notifications` (see
  [the SDK 58 entry](2026-10-27-expo-sdk-58.md)), push is listed in
  [Customer app](../product/03-customer-app.md) as "a nice touch; confirm with Acme" and has
  never been confirmed, and adding it needs a native build rather than Expo Go. The in-app
  route needs no new dependency and no sign-off.
- **Consequence to accept:** a client who does not open the app is not told. The permanent
  notice on the order is what makes that recoverable.
- **Status:** ✅ Agreed
- **Superseded in part, 26 Nov 2026:** Acme has since confirmed push. The "no push" half no
  longer holds; see [the push notifications entry](2026-11-26-order-push-notifications.md).
  The in-app notices and "no email" stand.

### D7 · Nothing records that the client saw it
- **Decision:** the client makes no write. Whether they have read a change is kept on their
  own device only, and solely to stop the full-screen notice repeating.
- **Why:** the customer side of the API is read-only by design, with placing an order as the
  single sanctioned exception. Adding a second write to record a read would be a poor trade
  for what it buys, because a device-local flag cannot prove anything anyway.
- **Consequence to accept:** Acme cannot demonstrate that a client was informed. The audit
  trail covers what Acme did, not what the client read.
- **Status:** ✅ Agreed
