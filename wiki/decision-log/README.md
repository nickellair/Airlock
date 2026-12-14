# Decision Log

A record of **what Acme asked for, what we agreed, and why**. It covers client emails,
meeting notes and calls.

It's more than a message archive. Every entry turns a conversation into clear decisions
that change what we build.

## How to read it

- One file per conversation, named by date: `YYYY-MM-DD-short-title.md`.
- Newest decisions win. If a decision here disagrees with a product page or the proposal,
  **follow the decision** until that page is updated.
- Each decision says which proposal section it changes and which wiki pages need updating.

## Decision status

| Status                     | Meaning                                                                       |
| -------------------------- | ----------------------------------------------------------------------------- |
| ✅ **Agreed**              | Clear and accepted. Build it this way                                         |
| ❓ **Needs clarification** | We know the direction, but a detail must be confirmed with Acme before building |
| 📝 **Wiki updated**        | The product pages now reflect this decision                                   |
| ❌ **Not doing**           | Discussed and rejected (keep it here so nobody asks again)                    |

## Adding an entry

Copy this into a new file:

```markdown
# <Title>

**Date:** 9 Sep 2026 · **With:** names (company) · **Channel:** email / meeting / call

## Summary

One or two lines.

## Decisions

### D1 · Short title

- **Proposal:** §x.x: what it said
- **Acme said:** their words
- **Decision:** what we will do
- **Status:** ✅ Agreed / ❓ Needs clarification
- **Wiki to update:** product/…

## Open questions

- …

## Next steps

- …
```

Keep it short. Money, invoices and commercial terms **never** go here; those live
outside the wiki.

## Entries

| Date        | Entry                                                                                                                                                                        |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 9 Sep 2026  | [Acme's remarks on the proposal](2026-09-09-acme-remarks-on-proposal.md)                                                                                                         |
| 13 Oct 2026 | [Tooling bootstrap for the three-app codebase](2026-10-13-tooling-bootstrap.md)                                                                                              |
| 26 Oct 2026 | [Address, not branch, is the product's term](2026-10-26-address-not-branch.md)                                                                                               |
| 26 Oct 2026 | [A product's photo can be changed from its own panel](2026-10-26-product-photo-upload.md)                                                                                    |
| 27 Oct 2026 | [The customer app moves to Expo SDK 58](2026-10-27-expo-sdk-58.md)                                                                                                           |
| 8 Nov 2026  | [Acme can reduce an order while acknowledging it](2026-11-08-order-revision.md)                                                                                                |
| 11 Nov 2026 | [Auditing: what is recorded and what is not](2026-11-11-audit-layer.md)                                                                                                      |
| 13 Nov 2026 | [The Acme Assistant is an AI assistant, and its scope is settled](2026-11-13-assistant-scope.md)                                                                               |
| 22 Nov 2026 | [The Acme Assistant chat screen: how it handles the cart and the conversation](2026-11-22-assistant-chat-screen.md)                                                            |
| 26 Nov 2026 | [Acme confirms push notifications](2026-11-26-order-push-notifications.md)                                                                                                     |
| 26 Nov 2026 | [An Administrator can reset a staff member's password](2026-11-26-admin-password-reset.md)                                                                                   |
| 27 Nov 2026 | [Shipment and invoice numbers, a client credit limit, a Next step column, Copy order details, and role descriptions](2026-11-27-reference-numbers-credit-limit-and-roles.md) |
| 7 Dec 2026  | [Division access for staff, favourites in the app, and paging in the approval picker](2026-12-07-division-access-favourites-and-approval-paging.md)                          |
| 7 Dec 2026  | [Client codes are Acme's own customer numbers](2026-12-07-client-code-format.md)                                                                                               |
| 10 Dec 2026 | [Orders have three statuses: Placed, Acknowledged, Delivered](2026-12-10-three-order-statuses.md)                                                                            |
| 10 Dec 2026 | [SO numbers are Acme Gourmet's own sales order numbers](2026-12-10-sales-order-number-format.md)                                                                               |
| 11 Dec 2026 | [Acme Pantry is no longer a division; its products move to Acme Gourmet](2026-12-11-acme-pantry-folded-into-acme-gourmet.md)                                                             |
| 11 Dec 2026 | [Acme's contact details are set in the admin panel, and WhatsApp opens from the app and the assistant](2026-12-11-contact-details-and-whatsapp.md)                            |
| 14 Dec 2026 | [The invoice number is removed, and Mark as delivered is one click](2026-12-14-invoice-number-removed.md)                                                                   |
