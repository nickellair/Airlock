# The Acme Assistant is an AI assistant, always available, and its scope is settled

**Date:** 13 Nov 2026

## Summary

The 9 Sep 2026 proposal to turn the assistant into a WhatsApp chat link
([initial scope](2026-09-09-initial-scope.md), D9) had blocked the feature. It is now closed:
the AI assistant is built, and it takes the place of the WhatsApp chat. The same pass
settles the minimum order value (9 Sep D4) and brings the assistant's scope in line with
everything decided since its product page was written.

What the assistant does today is described in [AI Assistant](../product/05-ai-assistant.md).

## Decisions

### D1 · The AI assistant replaces the WhatsApp chat
- **Decision:** the assistant entry points (the ✨ icon in every tab header and the Acme
  Assistant card on Shop) open the AI assistant, not WhatsApp. The assistant is **always
  available**: it is not limited to working hours and it shows no out-of-hours state.
- **Not changed:** the WhatsApp row on the app's Contact screen stays. It is a way to reach
  the distributor's people, not the assistant.
- **Status:** ✅ Agreed

### D2 · Order questions give the status and the SO number, nothing else
- **Before:** an example question asked the assistant for an invoice number.
- **Decision:** picklist and invoice numbers are not part of the product (9 Sep D6), so the
  assistant cannot give them and must not offer to. The example becomes "What is the SO
  number for order AC-841205?". An order question is answered with the order's **status**
  and its **SO number**, once staff have entered one.
- **Status:** ✅ Agreed

### D3 · The assistant says "address", never "branch"
- **Decision:** follows [Address, not branch](2026-10-26-address-not-branch.md). The
  assistant refers to the **address** an order is for and shows it on the cart card. A
  client may still type "my Karama branch"; the assistant understands it and answers with
  the address's own label.
- **Status:** ✅ Agreed

### D4 · Minimum order value: one amount for everyone, measured before VAT
- **Decision:**
  - The MOV is **one amount for all clients**, AED 300. There is no per-client override.
  - It is measured on the **subtotal, before VAT**.
  - Both match what `packages/contracts/src/order-rules.ts` already does, so behaviour does
    not change. Only the "unresolved" notes go.
- **Consequence:** D4 of [the order revision entry](2026-11-08-order-revision.md) (the MOV is
  not re-checked when staff reduce an order) rested on this. The MOV gates a client placing
  an order, which is consistent with it.
- **Status:** ✅ Agreed

### D5 · How the assistant builds an order
- **Decision:** the assistant fills the same cart the Cart screen shows, under the same
  rules, in this order:
  1. It finds each item in the client's own approved range. Anything else is declined.
  2. It applies the **MOQ**, in units. A request below the minimum is **rounded up and the
     client is told**: "The minimum for this item is 6 units, so I've added 6." It does not
     stop to ask first.
  3. It asks which **address** the order is for, unless the client has only one or already
     said.
  4. It shows the cart card: items, address, subtotal.
  5. If the subtotal is below the **MOV**, it **states the shortfall** ("Add AED 45 more to
     place your order") and the card's **Place order** button stays disabled, exactly as on
     the Cart screen. It does not refuse to add items, and it does not pick products to
     close the gap on its own.
  6. The client taps **Place order**. The assistant never places an order itself.
- **Why:** the assistant is a second way to fill the cart, not a second set of rules. A
  client must never get a different answer from the chat than from the Cart screen.
- **Status:** ✅ Agreed. **Refined by 22 Nov 2026 D1**
  ([chat screen](2026-11-22-assistant-chat-screen.md)): the cart card leads to the Cart
  screen, where the address is chosen and the order placed. Steps 3 and 6 now happen there.

### D6 · Order revisions are in the assistant's scope
- **Decision:** when staff have reduced an order while acknowledging it
  ([order revision](2026-11-08-order-revision.md)), the assistant says so whenever it talks
  about that order: which lines were reduced or withdrawn, the quantities before and after,
  and the new total. It can answer "Why is my order smaller?" and "What changed on
  AC-841205?" from the recorded revision.
- **Limits:** it reports a revision; it cannot make, undo or dispute one. For that it points
  the client to their account manager. It uses the revision entry's vocabulary and does not
  guess at a reason that was not recorded.
- **Status:** ✅ Agreed

### D7 · Inference runs on Azure
- **Decision:** the model behind the assistant is hosted on Microsoft Azure, in line with
  9 Sep D10. The choice of model and the backend's shape are recorded in
  `infra/decision-log/2026-11-15-assistant-model.md`.
- **Status:** ❌ Superseded in part by 16 Dec 2026 D1
  ([local-first](2026-12-16-local-first-and-domain-packs.md)): the Azure adapter is the
  cloud baseline that local models are compared against, not a requirement. Local models
  are the point.

### D8 · A reply is a short sentence plus cards
- **Decision:** every price, quantity, total, minimum, order status and SO number is shown on
  a card or in a fixed notice that airlock fills from the client's records. The assistant's
  own sentence contains no figure, no order reference, no status, and no product, client or
  address name. A sentence that states one is discarded before the client sees it, and the
  cards still stand.
- **Why:** it makes "never makes up products or prices" something the software guarantees,
  not something a language model is asked to do. The alternative, figures written inside
  sentences with airlock filling in each one, reads more naturally and is much harder to
  prove safe. This guarantee is also what makes it safe to swap in a weaker local model.
- **Cost accepted:** replies read as "Here is your price for that." above a card, not as
  "Chicken Breast is AED 172.00 per carton".
- **Status:** ✅ Agreed

### D9 · Account questions are answered only from the client record
- **Decision:** the assistant answers payment terms, the account manager's name and delivery
  addresses. For delivery cut-off times and how to contact the distributor it points to the
  Contact screen.
- **Why:** cut-off times and contact details were not stored anywhere in airlock, and account
  managers have no phone number on record. The assistant does not answer from memory, so
  what it does not hold, it does not say.
- **Status:** ✅ Agreed. **Superseded in part by 11 Dec 2026 D3**
  ([contact details](2026-12-11-contact-details-and-whatsapp.md)): contact details are now
  stored, and the assistant shows them on a contact card. Cut-off times are still not stored.

### D10 · Reordering, and what "my usual" means
- **Decision:** a client can ask to repeat their last order or a named one. It is rebuilt
  from today's range at today's prices, and items no longer available are named. "My usual"
  is the items in at least two of the client's last five orders, at the most recent
  quantity. With fewer than two orders there is no usual, and the assistant says so.
- **Status:** ✅ Agreed

### D11 · The chat adds to the cart and never takes away
- **Decision:** the assistant adds items and raises quantities. It never removes a line or
  lowers a quantity. Those stay Cart screen actions.
- **Why:** an addition the client did not want is visible on the cart card before they place
  the order. A removal they did not want is something missing, which is far easier to
  overlook.
- **Status:** ✅ Agreed

### D12 · A limit of 100 messages a day per client, and 90 days of records
- **Decision:** each client business may send 100 messages in a Dubai day. Past that the
  assistant says so and points to the Contact screen. Every conversation is recorded so that
  what the assistant told a client can be checked, and the client is told so on the first
  reply. Records are deleted after 90 days and are never shown back to the client.
- **Why per business and not per person:** airlock has no user below the client.
- **Status:** ✅ Agreed
