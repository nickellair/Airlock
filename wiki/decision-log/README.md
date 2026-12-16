# Decision Log

A record of **why Airlock works the way it does**. Each entry turns a design question into
clear decisions and the reasoning behind them.

The [product pages](../product/01-overview.md) say what the platform does today and are kept
current. This log says why, and how it got there. When a product page and an entry disagree,
the product page describes the current behaviour and the entry is history; if the product
page is wrong about the code, fix the product page.

## How to read it

- One file per decision, named by date: `YYYY-MM-DD-short-title.md`.
- Decisions are numbered within an entry (D1, D2, ...). Code comments cite them as
  "27 Nov 2026 D6", so an entry's numbers never change meaning once written.
- Superseded decisions stay in place, marked with what replaced them, so the history reads
  in order.

## Decision status

| Status                     | Meaning                                                        |
| -------------------------- | -------------------------------------------------------------- |
| ✅ **Agreed**              | Settled. Build it this way                                     |
| ❓ **Needs clarification** | The direction is known, but a detail is assumed or still open  |
| ❌ **Not doing**           | Discussed and rejected, or superseded (kept so nobody asks again) |

## Adding an entry

Copy this into a new file:

```markdown
# <Title>

**Date:** 16 Dec 2026

## Summary

One or two lines.

## Decisions

### D1 · Short title

- **Before:** how it worked until now, if anything changes
- **Need:** the problem, in plain words
- **Decision:** what we will do
- **Why:** the reasoning, and any cost accepted
- **Status:** ✅ Agreed / ❓ Needs clarification / ❌ Not doing

## Open questions

- …
```

Keep it short. No real people, companies or customer data: everything in this repository is
synthetic.

## Entries

| Date        | Entry |
| ----------- | ----- |
| 9 Sep 2026  | [Initial scope changes](2026-09-09-initial-scope.md) |
| 13 Oct 2026 | [Tooling bootstrap for the three-app codebase](2026-10-13-tooling-bootstrap.md) |
| 26 Oct 2026 | [Address, not branch, is the product's term](2026-10-26-address-not-branch.md) |
| 26 Oct 2026 | [A product's photo can be changed from its own panel](2026-10-26-product-photo-upload.md) |
| 27 Oct 2026 | [The customer app moves to Expo SDK 58](2026-10-27-expo-sdk-58.md) |
| 8 Nov 2026  | [Staff can reduce an order while acknowledging it](2026-11-08-order-revision.md) |
| 11 Nov 2026 | [Auditing: what is recorded and what is not](2026-11-11-audit-layer.md) |
| 13 Nov 2026 | [The Acme Assistant is an AI assistant, and its scope is settled](2026-11-13-assistant-scope.md) |
| 22 Nov 2026 | [The Acme Assistant chat screen: how it handles the cart and the conversation](2026-11-22-assistant-chat-screen.md) |
| 26 Nov 2026 | [Push notifications, one for each stage of an order](2026-11-26-order-push-notifications.md) |
| 26 Nov 2026 | [An Administrator can reset a staff member's password](2026-11-26-admin-password-reset.md) |
| 27 Nov 2026 | [Shipment and invoice numbers, a client credit limit, a Next step column, Copy order details, and role descriptions](2026-11-27-reference-numbers-credit-limit-and-roles.md) |
| 7 Dec 2026  | [Division access for staff, favourites in the app, and paging in the approval picker](2026-12-07-division-access-favourites-and-approval-paging.md) |
| 7 Dec 2026  | [Client codes are the distributor's own customer numbers](2026-12-07-client-code-format.md) |
| 10 Dec 2026 | [Orders have three statuses: Placed, Acknowledged, Delivered](2026-12-10-three-order-statuses.md) |
| 10 Dec 2026 | [SO numbers are Acme Gourmet's own sales order numbers](2026-12-10-sales-order-number-format.md) |
| 11 Dec 2026 | [Acme Pantry is no longer a division; its products move to Acme Gourmet](2026-12-11-acme-pantry-folded-into-acme-gourmet.md) |
| 11 Dec 2026 | [Contact details are set in the admin panel, and WhatsApp opens from the app and the assistant](2026-12-11-contact-details-and-whatsapp.md) |
| 14 Dec 2026 | [The invoice number is removed, and Mark as delivered is one click](2026-12-14-invoice-number-removed.md) |
| 16 Dec 2026 | [Airlock is local-first, and its business domain is a swappable pack](2026-12-16-local-first-and-domain-packs.md) |
