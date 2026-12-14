# Customer App

The app Acme's clients use on their phones (iPhone and Android). It follows the **approved
prototype, Design A · Classic**. Open it and click through before building.

**Bottom tabs:** 🛍️ Shop · 🛒 Cart · 📦 Orders · 👤 Account

The ✨ AI Assistant can be opened from every tab (an icon in the top-right of each header).

---

## 1. Splash

- Gold "Acme" mark, **airlock**, "Food Group · Dubai", and a short loading animation.
- Goes to Sign in automatically after ~2 seconds, or on tap.
- If the user is already signed in, go straight to Shop.

## 2. Sign in (email + code, no passwords)

**Step 1: Email**

| Element | Details |
| ------- | ------- |
| Title | "Welcome back" · "Sign in with your work email" |
| Field | Email |
| Primary button | **Send code** |
| Small line | "Accounts are created by Acme. Contact your account manager." (There is **no sign-up button**.) |
| Footer | "Acme Foods · Dubai, UAE · Closed B2B system" |

**Step 2: Code**

| Element | Details |
| ------- | ------- |
| Title | "Check your email" · "We sent a 6-digit code to **chef@restaurant.example**" |
| Code boxes | 6 boxes. Paste works, and the phone's "code from email" suggestion fills them. Signs in automatically on the 6th digit |
| Links | "Resend code" (after 30 seconds) · "Use a different email" |
| Wrong code | "That code isn't right. Try again." After 5 tries: "Please request a new code." |
| Expired code | "This code has expired. We've sent you a new one." |

- After signing in, the client stays signed in on that phone. No code is needed again until
  they sign out.
- The first time, show a one-line welcome on Shop: "Welcome to airlock, Copper Pot Kitchen 👋".

> The prototype's login has a card to pick between two demo clients and a password field.
> That is for the demo only. The real app signs in with **email + code**.

---

## 3. Shop (home)

The client's personal catalogue. Only **their approved products, at their prices**.

**Top to bottom:**

1. **Header:** the delivery location (e.g. "📍 Karama, Dubai"), the company name and the
   ✨ assistant icon.
2. **Search bar:** "Search your approved products". It matches name, code or brand. Show
   results as you type.
3. **Announcements:** offer cards from Acme, if any. Swipe through them; tap one to read it in
   full.
4. **Acme Assistant card:** "✨ Acme Assistant · AI. Reorder your staples or build an order in
   seconds. Just ask." Tap it to open the assistant.
5. **Shop by division:** Acme Frozen · Acme Gourmet. Only show divisions the client
   has products in.
6. **Shop by category:** big image tiles with item counts (e.g. "Poultry & Chicken · 9").
7. **Product list:** grouped by category. Once a category is picked, show chips across the
   top to switch quickly.

**Empty search:** "No products match "salmon"." Add a hint underneath: "Ask the Acme Assistant
or contact your account manager."

### Product card

| Shows | Example |
| ----- | ------- |
| Square photo | (large, crisp) |
| Tag badge (if any) | Best seller |
| Name | Chicken Breast Skinless Boneless |
| Code · packing | PC-BRB · 10 x 1kg / carton |
| Fixed price / unit | **AED 172.00** / carton |
| Button | **+ ADD**, which turns into a **− 2 +** stepper once added |

- If there is an MOQ, show "Min 2" under the price. The first tap on + ADD adds the minimum
  quantity.
- Prices never look editable: no input boxes, no strike-through "deals".

### Floating order bar

When the cart has items, a gold bar floats above the tabs:
**"AED 1,843.80 · 12 items · View cart →"**

---

## 4. Cart

**Header:** "My Cart" · "12 items · ready to submit"

| Section | Details |
| ------- | ------- |
| **Deliver to** | The chosen branch, e.g. "Deliver to **Karama**, Karama, Dubai". Tap to change. If the client has one address, pick it automatically. If they have several and none is picked, show an orange "Select delivery address" row |
| **Items** | Photo, name, code · packing, 🔒 "AED 172 / carton · fixed", − qty + stepper, line total, remove (trash) |
| **Summary** | Subtotal · VAT (5%) · **Estimated total** |
| **Button** | **Place order →**, disabled until an address is chosen ("Select address" instead) |

- Under the button, show a small note: "No payment now. Acme will confirm your order."
- **Empty cart:** "Your cart is empty. Add items from your approved products." Add a
  **Browse products** button.

### Choose delivery address

A full screen listing the client's saved addresses: label, address line, area, site contact,
phone. Selection is radio style, with **Confirm delivery address** at the bottom.

Note at the bottom: "Need a new delivery point? Contact your Acme account manager. Addresses
are managed by Acme."

---

## 5. Order placed

A full-screen celebration moment.

- ✓ big check
- **"Order placed"** · "Thanks, we've got your order."
- **YOUR REFERENCE: AC-841205** (large, easy to read out over the phone)
- Delivery branch and estimated total
- Button: **View my orders**

---

## 6. Orders

**Header:** "My Orders" · "{n} orders"

Each order card shows:

- Reference (**AC-841205**) and the status pill (Placed / Acknowledged / Delivered)
- Date · number of items · branch
- The first few items ("4 × Mozzarella Shredded…")
- Estimated total

Tap a card to open the **order detail**:

- A **status timeline** with all four steps, ticked off with date and time
- Reference numbers once Acme enters them: **SO**, **Picklist**, **Invoice**. Each is easy to copy
- Delivery address
- All items with quantity, price and line total
- Subtotal, VAT and estimated total

**Empty:** "📦 No orders yet. Your orders will appear here."

> When Acme updates an order, the change must show up straight away, and the client gets a
> push notification on their phone for each stage ("AC-841205 has been delivered").
> Confirmed by Acme on 26 Nov 2026: see
> [the decision](../decision-log/2026-11-26-order-push-notifications.md).

---

## 7. Account

| Item | Details |
| ---- | ------- |
| Profile card | Company initial, company name, client code, email |
| Delivery addresses | Read-only list. Note: "Managed by Acme. To add or change an address, please contact us." |
| Order history | Opens the Orders tab |
| Contact Acme | Acme's phone numbers, WhatsApp numbers and emails, in the order and with the labels an Administrator sets in the admin panel, then working hours and office address. Tap to call, open a WhatsApp chat or email |
| Sign out | Asks to confirm, then returns to Sign in (next time they'll need a new code) |

---

## Everyday details that make it feel premium

- **Fast.** Show grey placeholder shapes while loading, never a blank screen.
- **No internet:** show "You're offline. Your cart is saved." Never lose the cart.
- **Big touch targets.** People use this in busy kitchens, sometimes with gloves.
- **Every tap responds:** a slight press effect, plus a gentle buzz on + ADD and on Place order.
- **Numbers are always formatted:** "AED 1,843.80", never "1843.8".
- **Short, warm wording.** "We've got your order", not "Order submission successful".
