# AI assistant ("Acme Assistant" in the food pack)

A chat assistant inside the **customer app only**, not the admin panel. It knows the
client's products, prices, addresses and orders, and nothing else. Think of it as a polite,
fast sales-desk person who never gets tired.

It is **always available**. It has no working hours and is not a link to a WhatsApp chat.

It is also the platform's main subject for the [model lab](../model-lab/readme.md): a
multi-step, tool-calling agent working against real rules, where the rules that matter are
enforced in code whatever the model does.

## Where it lives

- The ✨ icon in the top-right of every tab.
- The **Acme Assistant** card on the Shop screen.
- It opens full screen: header "Acme Assistant · Ordering concierge", a close ✕ button, chat
  bubbles, quick-reply chips above the keyboard, and a message box.

## Its three jobs

| Job | The client might say… | The assistant… |
| --- | --------------------- | -------------- |
| **1. Answer product questions** | "What's my price for chicken breast?" · "Do you have anything in seafood?" · "What's the packing on the mozzarella?" | Answers from the client's own approved list, with name, packing and their fixed price |
| **2. Build an order** | "Add 5 cartons of whole chicken to my Karama order" · "Reorder my usual staples" | Puts the items in the cart, shows a summary and asks which address. **The client confirms before anything is sent** |
| **3. Answer order questions** | "Where is my last order?" · "What is the SO number for order AC-841205?" · "What changed on my order?" | Gives the status and the SO number Acme has entered, and any change Acme made to the order when acknowledging it |

It can also answer simple account questions from the client's record: their delivery
addresses, their payment terms and who their account manager is. Asked how to reach Acme, it
shows a contact card with the details an Administrator set, where "Chat on WhatsApp" opens a
chat with that number. For delivery cut-off times it points to the app's **Contact Acme**
screen, because the platform does not hold those and the assistant never answers from
memory.

**Reordering.** "Reorder my last order" and "reorder AC-841205" repeat that order at today's
range and today's prices, and say which items can no longer be ordered. "My usual" means the
items in at least two of the client's last five orders, at the most recent quantity.

**What it cannot do to the cart.** It adds items and raises quantities. It never removes a
line or lowers a quantity; that is done on the Cart screen.

**A daily limit.** Each client business may send 100 messages a day (the Dubai day). After
that the assistant says so and points to the Contact screen until the next day.

## How a reply is put together

Every reply is **a short sentence plus cards**. The sentence is the assistant's. The cards
are filled by airlock from the client's own records.

- Every price, quantity, total, minimum, order status and SO number is on a card. The
  assistant's sentence never contains one: no figure, no order reference, no status, and no
  product, client or address name. It introduces the cards and offers a next step.
- This is how "never makes up a price" is guaranteed and not merely asked for. A sentence
  that states a figure is thrown away before the client sees it, and the cards still stand.
- The cards are: a **product** (name, packing, the client's price), an **order** (status,
  SO number, lines, total), a **change** Acme made to an order, the client's **addresses**,
  their **account** details, and the **cart** card, which leads to the Cart screen.
- Short fixed notices cover the rest, such as "The minimum for this item is 6 units, so
  I've added 6" and "Add AED 64.00 more to place your order". airlock writes those from
  the cart, with the right amounts.

The conversations below show what the client reads. Where a figure appears, it is on a card
or in a notice.

## Example conversations

**Product question**

> **Client:** What's my price for chicken breast?
> **Assistant:** Here is your price for that. Want me to add some to your cart?
> *Product card: Chicken Breast Skinless Boneless (PC-BRB) · 10 x 1kg · **AED 172.00 per
> carton***
> *[ Review cart ] [ Browse my products ]*

**Building an order**

> **Client:** Add 5 cartons of whole chicken to my Karama order
> **Assistant:** Those are in your cart to review.
> *Cart card: **5 × Whole Chicken** (10 x 1kg / carton) at AED 118.00 · subtotal
> **AED 590.00** before VAT · [ Review and place order ]*
> *[ Review cart ]*

The items go into the cart as the reply appears, and the tab badge updates at once. The
chat shows a **mini cart card**: what was added, the subtotal before VAT and any shortfall.
Its button, **Review and place order**, closes the chat onto the Cart screen, where the
client chooses the address and places the order, exactly as for an order built by hand.
The chat itself never places an order, and the assistant never says one has been placed.

A product card in the chat has a single **Add** button that adds the minimum quantity.
Quantities are changed on the Cart screen. The conversation lasts until the app is closed
or the client signs out; nothing is stored on the phone.

## How it builds an order

The assistant fills the same cart the Cart screen shows, under the same rules. A client must
never get a different answer from the chat than from the Cart screen.

1. It finds each item on the client's own approved list. Anything else is declined.
2. It applies the **minimum quantity (MOQ)**, counted in units. If the client asks for less,
   it **rounds up and says so**: "The minimum for this item is 6 units, so I've added 6."
   It does not stop to ask first.
3. It puts the items in the cart and shows the mini cart card: items and subtotal. The
   **address** is chosen on the Cart screen.
4. If the subtotal is below the **Minimum Order Value** (AED 300 for every client, measured
   before VAT), it **states the shortfall**: "Add AED 45 more to place your order." The
   Cart screen's **Place order** button stays disabled until the cart reaches it. The
   assistant still adds the items, and it does not choose products to close the gap on its
   own.
5. The client taps **Review and place order**, then **Place order** on the Cart screen.

**Below the minimum order value**

> **Client:** Add 2 cartons of whole chicken
> **Assistant:** Those are in your cart. It needs a little more before you can place it.
> *Cart card: **2 × Whole Chicken** at AED 118.00 · subtotal **AED 236.00** before VAT ·
> [ Review and place order ]*
> *Notice: Add **AED 64.00 more** to place your order.*
> *[ Browse my products ] [ Review cart ]*

**Order status**

> **Client:** Where is my last order?
> **Assistant:** Here is your most recent order.
> *Order card: **AC-841205** · 16 Jun · Karama · **Acknowledged** · SO number
> **AC-G-LSO/55021** · lines and total*

The card shows the SO number once Acme has entered one, and leaves it out until then.

**An order Acme changed**

Acme can reduce an order while acknowledging it: lower a quantity or take a line off. When
that has happened, the assistant says so whenever it talks about that order.

> **Client:** What changed on AC-841205?
> **Assistant:** Acme changed this order when acknowledging it. Your account manager can
> help with anything about the change.
> *Change card: **Whole Chicken** 5 cartons reduced to 3 · **Chicken Wings** withdrawn ·
> new total **AED 354.00** before VAT*
> *Account card: account manager **Alex Morgan** · payment terms*

The account card gives the account manager's name. airlock holds no phone number for
account managers, so the assistant never gives one. To reach Acme, the client uses the
Contact screen.

The assistant reports a change. It cannot make one, undo one or dispute one, and it never
guesses at a reason Acme did not record.

**Something it can't do**

> **Client:** Can you give me 10% off?
> **Assistant:** I can't change prices. They're set by Acme for your account. Your account
> manager can help with pricing.
> *Account card: account manager **Alex Morgan** · payment terms*

## Rules it must never break

1. **Never makes up products or prices.** If something isn't on the client's list, it says
   so: "That's not on your approved list. Your account manager can help."
2. **Only the client's own range.** It never mentions products the client can't order.
3. **Prices are fixed.** No discounts, no deals, no "approximately".
4. **Never places an order on its own.** It prepares the cart; the client taps to confirm.
5. **Respects the minimums.** Minimum quantity: "The minimum for this item is 6 units, so
   I've added 6." Minimum order value: the order cannot be placed until the cart reaches it.
6. **Never shares another client's information.** Not even whether another client exists.
7. **Stays on topic.** Products, orders, delivery and the account. For anything else:
   "I can only help with your Acme orders and products."
8. **Never mentions picklist, shipment or invoice numbers.** They are not part of the product. An
   order has a status and an SO number.
9. **Never changes an order already placed.** It reports what Acme changed; it does not
   change anything itself.

## Personality

- Warm, brief and professional, like a good hotel concierge.
- The client's company name and the labels of their addresses appear on cards, never in
  the assistant's own sentence.
- Short answers. Several items are several cards, not a list inside a sentence.
- Always offers a next step with **quick-reply chips**. The chips come from a fixed list:
  "Review cart", "Browse my products", "Reorder my last order", "Where is my last order?",
  "My delivery addresses" and "Contact Acme".
- A greeting that names the account is fixed text the app fills from the client's record,
  because the assistant's own sentences cannot name it.

## How it should feel

- Replies appear quickly, with a small "typing…" animation.
- Products are shown as small tappable product cards.
- After the assistant adds items, the cart badge on the tab bar updates right away.
- Closing the chat never loses the cart.

## How it works underneath

- **Lookups decide what the model sees.** The model calls tools (search the range, read an
  order, propose a cart, and so on) in `codebase/apps/api/src/assistant/`. Every tool is
  scoped to the signed-in client in code, so the model has no way to reach another client's
  data, whatever it is asked.
- **Cards are filled by the platform, not the model.** The model writes the sentence and
  chooses which cards to show. A sentence that states a figure, reference, status or name is
  repaired or discarded before the client sees it.
- **The model is behind a port.** With no model configured, the default, a scripted model
  searches the client's range for whatever was typed, which is what the unit and e2e suites
  run against. An Azure OpenAI adapter is the cloud baseline. Local model runtimes are the
  model lab's work.
- **The system prompt** is `codebase/apps/api/src/assistant/system-prompt.ts`, and evaluation
  cases are in `codebase/apps/api/test/assistant-eval.cases.ts`.
- **Records:** every conversation is kept for 90 days so what the assistant said can be
  checked, the client is told so on the first reply, and it is never shown back to them.
