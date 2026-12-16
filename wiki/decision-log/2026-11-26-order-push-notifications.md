# Push notifications, one for each stage of an order

**Date:** 26 Nov 2026

## Summary

The customer app had carried push notifications as optional since the first draft, and
[the order revision entry](2026-11-08-order-revision.md) (D6) built the only notice the app
had on the assumption that there might be no push. Push is now in: clients are told on their
phone when an order moves.

Before this, nothing was pushed and nothing polled. The app learned that staff had reduced an
order only when the client opened it and the order list reloaded, and it then showed a
full-screen notice once per device. A client who did not open the app was told nothing,
about a revision or about any other step. This entry replaces that with a notification for
every stage.

How it is delivered is compared in [the notifications design](../engineering/notifications-hld.md)
and settled in D6.

## Decisions

### D1 · Clients get push notifications on their phone
- **Decision:** the customer app receives an operating-system push notification when an
  order changes. This replaces the "no push" half of D6 in
  [the order revision entry](2026-11-08-order-revision.md). The "no email" half stands.
- **Status:** ✅ Agreed

### D2 · Every stage of the order's life sends one
- **Decision:** a notification goes out when an order is **placed** (the distributor has
  received it), **acknowledged**, **acknowledged with changes** (the revision),
  **dispatched** and **delivered**. One per step, never one per line or per field. An
  acknowledgement that carries a revision is a single notification that says the order
  changed, not two.
- **Why:** the order statuses are the only moments a client cares about, and the revision is
  the one that costs them something if missed.
- **Covers both ways an order moves:** a step taken on screen in the admin panel, and one
  that arrives through the Orders import.
- **Status:** ✅ Agreed. **Superseded in part by 10 Dec 2026 D4**
  ([three order statuses](2026-12-10-three-order-statuses.md)): Dispatched is gone, and so is
  its notification.

### D3 · The notices already in the app stay
- **Decision:** the full-screen revision notice, the marked card in the Orders list and the
  permanent account of the change on the order are kept as they are. A push is how the
  client hears; the app is still where they read what changed.
- **Why:** a notification can be swiped away or switched off in the phone's settings. The
  order itself has to remain a complete record without it.
- **Status:** ✅ Agreed

### D4 · Notifications go to the account, not to a person
- **Decision:** every phone signed in to a client's account receives the notification.
- **Why:** a client is a business with one sign-in, and the product has no record of the
  separate people behind it. Several phones may be signed in at once, and there is no way to
  tell which one placed the order that matters to whom.
- **Status:** ❓ Assumed. A kitchen with three phones gets three alerts.

### D5 · Android and iOS both
- **Decision:** notifications ship on both platforms. The app is built for iOS as well as
  Android, through EAS in the cloud, so the local Xcode limit recorded in
  [the SDK 58 entry](2026-10-27-expo-sdk-58.md) does not block it.
- **What it needs:** a Firebase project for Android and an Apple push key (APNs) for iOS,
  both uploaded to the EAS project. See section 8 of
  [the notifications design](../engineering/notifications-hld.md).
- **Status:** ✅ Agreed

### D6 · How it is delivered
- **Decision:** the options compared in [the notifications design](../engineering/notifications-hld.md)
  are settled: Expo's push service behind a swappable sender, a queue table in the existing
  Postgres database, and the app refetching orders on a push and on returning to the
  foreground. No new cloud resource.
- **Note:** Expo's push service is an outside relay. In a deployment with no outbound
  network, `PUSH_SENDER=log` selects the log adapter of the same `PushSender` port, and the in-app notices
  (D3) carry the change on their own.
- **Status:** ✅ Agreed

## Open questions

- **Can a client switch them off inside the app,** or is the phone's own setting enough?
- **Should staff see that a client was notified?** D7 of the order revision entry accepts
  that staff cannot demonstrate a client was informed. A push can at least be recorded as
  sent. Whether the admin panel shows that is not settled.
- **Order emails remain out.** Nothing here adds them.
