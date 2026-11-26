# Acme confirms push notifications, one for each stage of an order

**Date:** 26 Nov 2026 · **With:** Acme Foods, relayed by product · **Channel:** not recorded

## Summary

[Customer app](../product/03-customer-app.md) has carried push notifications as "a nice
touch; confirm with Acme" since the first draft, and
[the order revision entry](2026-11-08-order-revision.md) (D6) built the only notice the app
has on the assumption that the answer might be no. Acme has now confirmed: clients are to be
told on their phone when an order moves.

What exists today is narrower than the word suggests. Nothing is pushed and nothing polls.
The app learns that Acme reduced an order only when the client opens it and the order list
reloads, and it then shows a full-screen notice once per device. A client who does not open
the app is not told anything, about a revision or about any other step. This entry replaces
that with a notification for every stage.

How it is delivered is an engineering choice and is not decided here. The options are
compared in [the notifications design](../engineering/notifications-hld.md), and whichever
is chosen is recorded in `infra/decision-log/`.

## Decisions

### D1 · Clients get push notifications on their phone
- **Proposal:** not in the proposal. `product/03-customer-app.md` listed it as optional.
- **Acme said:** confirmed that phone push notifications are wanted.
- **Decision:** the customer app sends an operating-system push notification when an order
  changes. This replaces the "no push" half of D6 in
  [the order revision entry](2026-11-08-order-revision.md). The "no email" half stands.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/03-customer-app.md` (done), `product/02-core-concepts.md`

### D2 · Every stage of the order's life sends one
- **Decision:** a notification goes out when an order is **placed** (Acme has received it),
  **acknowledged**, **acknowledged with changes** (the revision), **dispatched** and
  **delivered**. One per step, never one per line or per field. An acknowledgement that
  carries a revision is a single notification that says the order changed, not two.
- **Why:** the four statuses in `product/02-core-concepts.md` are already the only moments
  a client cares about, and the revision is the one that costs them something if missed.
- **Covers both ways an order moves:** a step taken on screen in the admin panel, and one
  that arrives through the Orders import.
- **Status:** ✅ Agreed

### D3 · The notices already in the app stay
- **Decision:** the full-screen revision notice, the marked card in the Orders list and the
  permanent account of the change on the order are kept as they are. A push is how the
  client hears; the app is still where they read what changed.
- **Why:** a notification can be swiped away or switched off in the phone's settings. The
  order itself has to remain a complete record without it.
- **Status:** ❓ Assumed. Nobody has asked for them to go.

### D4 · Notifications go to the account, not to a person
- **Decision:** every phone signed in to a client's account receives the notification.
- **Why:** a client is a business with one sign-in, and the product has no record of the
  separate people behind it. Several phones may be signed in at once, and there is no way
  to tell which one placed the order that matters to whom.
- **Status:** ❓ Assumed. Confirm with Acme that a kitchen with three phones wants three alerts.

### D5 · Android and iOS both
- **Decision:** notifications ship on both platforms. The app is built for iOS as well as
  Android, through EAS in the cloud, so the local Xcode limit recorded in
  [the SDK 58 entry](2026-10-27-expo-sdk-58.md) does not block it.
- **What it needs from Acme:** an Apple Developer account in Acme's name, an Apple push key
  (APNs) uploaded to the EAS project, and, for UAT installs, each tester's iPhone
  registered for ad hoc distribution. Android needs a Firebase project, also in Acme's name.
- **Status:** ✅ Agreed

### D6 · How it is delivered
- **Decision:** the options compared in [the notifications design](../engineering/notifications-hld.md)
  are settled: Expo's push service behind a swappable sender, a queue table in the existing
  Postgres database, and the app refetching orders on a push and on returning to the
  foreground. No new Azure resource.
- **Status:** ✅ Agreed

## Open questions

- **Can a client switch them off inside the app,** or is the phone's own setting enough?
- **Does Acme need to see that a client was notified?** D7 of the order revision entry accepts
  that "Acme cannot demonstrate that a client was informed." A push can at least be recorded
  as sent. Whether the admin panel should show that is not settled.
- **Exact wording** of each notification. The design proposes one line per stage.
- **Order emails remain out.** Nothing here adds them, and mail from `acmefoods.example` is
  not deliverable until the sender is verified.

## Next steps

- Acme to create the Firebase project and the Apple Developer account, both in Acme's name.
- Upload the Firebase service-account key and the APNs key to the EAS project.
- Update `product/02-core-concepts.md` once the wording is agreed.
