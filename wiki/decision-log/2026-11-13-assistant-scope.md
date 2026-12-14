# The Acme Assistant is an AI assistant, always available, and its scope is settled

**Date:** 13 Nov 2026 · **With:** internal (product, engineering) · **Channel:** internal

## Summary

Remark D9 in [Acme's remarks](2026-09-09-acme-remarks-on-proposal.md) asked for the assistant to
become a WhatsApp chat link and has blocked the feature since 9 Sep. It is now closed: the AI
assistant is built, and it takes the place of the WhatsApp chat. The same pass closes the two
open parts of remark D4 (minimum order value) and brings the assistant's scope in line with
everything decided since its product page was written.

[AI Assistant](../product/05-ai-assistant.md) has been rewritten to match this entry.

## Decisions

### D1 · The AI assistant replaces the WhatsApp chat; remark D9 is closed
- **Proposal:** §3.7: built-in AI Copilot
- **Decision:** the assistant entry points (the ✨ icon in every tab header and the Acme
  Assistant card on Shop) open the AI assistant. They do not open WhatsApp. The assistant is
  **always available**: it is not limited to working hours and it shows no out-of-hours
  state.
- **Not changed:** the WhatsApp row on the app's Contact screen stays. It is a way to reach
  Acme's people, not the assistant.
- **Status:** 📝 Wiki updated

### D2 · Order questions give the status and the SO number, nothing else
- **Proposal:** §3.7: "What was my invoice number for order AC-8413?"
- **Decision:** remark D6 removed picklist and invoice numbers from the product, so the
  assistant cannot give them and must not offer to. The example question becomes "What is
  the SO number for order AC-841205?". An order question is answered with the order's
  **status** and its **SO number**, once Acme has entered one.
- **Status:** 📝 Wiki updated

### D3 · The assistant says "address", never "branch"
- **Decision:** follows [Address, not branch](2026-10-26-address-not-branch.md). The
  assistant asks which **address** an order is for and shows the address on the cart card.
  A client may still type "my Karama branch"; the assistant understands it and answers with
  the address's own label.
- **Status:** 📝 Wiki updated

### D4 · Minimum order value: one amount for everyone, measured before VAT; remark D4 is closed
- **Decision:**
  - The MOV is **one amount for all clients**, AED 300. There is no per-client override.
  - It is measured on the **subtotal, before VAT**.
  - Both match what the code already does in `packages/contracts/src/order-rules.ts`, so
    nothing about the behaviour changes. Only the "unresolved" notes go.
- **Consequence:** D4 in [the order revision entry](2026-11-08-order-revision.md) (the MOV
  is not re-checked when Acme reduces an order) was an assumption resting on this remark. The
  remark is now answered and says the MOV gates a client placing an order, which is
  consistent with that assumption. It still has not been put to Acme.
- **Status:** ✅ Agreed
- **Wiki to update:** product/02-core-concepts, 03-customer-app (Cart)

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
- **Status:** 📝 Wiki updated

### D6 · Order revisions are in the assistant's scope
- **Decision:** when Acme has reduced an order while acknowledging it
  ([order revision](2026-11-08-order-revision.md)), the assistant says so whenever it talks
  about that order: which lines were reduced or withdrawn, the quantities before and after,
  and the new total. It can answer "Why is my order smaller?" and "What changed on
  AC-841205?" from the recorded revision.
- **Limits:** it reports a revision; it cannot make, undo or dispute one. For that it points
  the client to their account manager. It uses the revision entry's vocabulary and does not
  guess at a reason Acme did not record.
- **Status:** 📝 Wiki updated

### D7 · Inference runs on Azure
- **Decision:** the model behind the assistant is one hosted on Microsoft Azure, in line
  with remark D10 (Azure only). No other AI provider is used. The choice of model and the
  backend's shape are an engineering decision and will be recorded in
  `infra/decision-log/`.
- **Status:** ✅ Agreed

### D8 · A reply is a short sentence plus cards
- **Decision:** every price, quantity, total, minimum, order status and SO number is shown
  on a card or in a fixed notice that airlock fills from the client's records. The
  assistant's own sentence contains no figure, no order reference, no status, and no
  product, client or address name. A sentence that states one is discarded before the
  client sees it, and the cards still stand.
- **Why:** it makes "never makes up products or prices" something the software guarantees
  and not something a language model is asked to do. The alternative, figures written
  inside sentences with airlock filling in each one, reads more like the original
  examples and is much harder to prove safe.
- **Cost accepted:** replies read as "Here is your price for that." above a card, not as
  "Chicken Breast is AED 172.00 per carton".
- **Status:** 📝 Wiki updated

### D9 · Account questions are answered only from the client record
- **Decision:** the assistant answers payment terms, the account manager's name and
  delivery addresses. For delivery cut-off times and how to contact Acme it points to the
  Contact screen.
- **Why:** cut-off times and Acme's contact details are not stored anywhere in airlock,
  and account managers have no phone number on record. The assistant does not answer from
  memory, so what it does not hold, it does not say.
- **Superseded in part, 11 Dec 2026:** Acme's contact details are now set in the admin panel,
  and the assistant shows them on a contact card. Cut-off times are still not stored. See
  [the 11 Dec entry](2026-12-11-contact-details-and-whatsapp.md), D3.
- **Status:** 📝 Wiki updated

### D10 · Reordering, and what "my usual" means
- **Decision:** a client can ask to repeat their last order or a named one. It is rebuilt
  from today's range at today's prices, and items no longer available are named. "My usual"
  is the items in at least two of the client's last five orders, at the most recent
  quantity. With fewer than two orders there is no usual, and the assistant says so.
- **Status:** 📝 Wiki updated

### D11 · The chat adds to the cart and never takes away
- **Decision:** the assistant adds items and raises quantities. It never removes a line or
  lowers a quantity. Those stay Cart screen actions.
- **Why:** an addition the client did not want is visible on the cart card before they
  place the order. A removal they did not want is something missing, which is far easier to
  overlook.
- **Status:** 📝 Wiki updated

### D12 · A limit of 100 messages a day per client, and 90 days of records
- **Decision:** each client business may send 100 messages in a Dubai day. Past that the
  assistant says so and points to the Contact screen. Every conversation is recorded so
  that what the assistant told a client can be checked, and the client is told so on the
  first reply. Records are deleted after 90 days and are never shown back to the client.
- **Why per business and not per person:** airlock has no user below the client.
- **Status:** 📝 Wiki updated

## Open questions
- Order revision D4 (MOV not re-checked on a revision) is still an assumption to confirm
  with Acme.
- Remark D8 (what order detail the client app shows) is still open. The assistant shows no
  more about an order than the Orders screen does.

## Next steps
- [x] Settle the assistant's backend architecture and record it under `infra/decision-log/`
      (see `infra/decision-log/2026-11-15-assistant-model.md`)
- [ ] Update product/02-core-concepts and 03-customer-app (Cart) for the closed MOV questions
- [x] Build the chat screen and remove the "coming soon" line from the two entry points
      (22 Nov, see [the chat screen entry](2026-11-22-assistant-chat-screen.md))
