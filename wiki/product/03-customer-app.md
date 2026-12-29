# Customer app

The app people at client businesses use on their phones, Android and iOS, built with Expo.
Wording below is the food pack's.

**Bottom tabs:** Shop · Favourites · Cart · Orders · Account

The AI assistant opens from every tab, through an icon at the top right of each header.

To see every screen state without a backend, open the `/dev` route in a development build.

---

## 1. Splash

- The pack's mark and wordmark with a short loading animation.
- Goes to Sign in after about 2 seconds, or on tap. If already signed in, goes straight to
  Shop.

## 2. Sign in (email and code, no passwords)

**Step 1: Email**

| Element | Details |
| ------- | ------- |
| Title | "Welcome back" · "Sign in with your work email" |
| Field | Email |
| Primary button | **Send code** |
| Small line | "Accounts are created by Acme. Contact your account manager." There is **no sign-up button** |
| Footer | The pack's company line and "Closed B2B system" |

**Step 2: Code**

| Element | Details |
| ------- | ------- |
| Title | "Check your email" · "We sent a 6-digit code to **chef@restaurant.example**" |
| Code boxes | 6 boxes. Paste works, and the phone's "code from email" suggestion fills them. Signs in on the 6th digit |
| Links | "Resend code" (after 30 seconds) · "Use a different email" |
| Wrong code | "That code isn't right. Try again." After 5 tries: "Please request a new code." |
| Expired code | "This code has expired. We've sent you a new one." |

After signing in, the client stays signed in on that phone until they sign out.

---

## 3. Shop (home)

The client's personal catalogue: only **their approved products, at their prices**.

Top to bottom:

1. **Header:** the delivery location, the company name and the assistant icon.
2. **Search:** "Search your approved products". Matches name, code or brand as you type.
3. **Announcements:** offer cards, if any. Swipe through; tap to read in full. (Fixture data
   for now; see [Core concepts › Announcements](02-core-concepts.md#announcements).)
4. **Assistant card:** "Reorder your staples or build an order in seconds. Just ask."
5. **Shop by division:** only divisions the client has products in.
6. **Shop by category:** image tiles with item counts, such as "Poultry & Chicken · 9".
7. **Product list:** grouped by category, with chips across the top to switch quickly.

**Empty search:** "No products match "salmon"." with a hint: "Ask the Acme Assistant or
contact your account manager."

### Product card

| Shows | Example |
| ----- | ------- |
| Square photo | Large and crisp; the category image if the product has none |
| Tag badge (if any) | Best seller |
| Name | Chicken Breast Skinless Boneless |
| Code · packing | PC-BRB · 10 x 1kg / carton |
| Fixed price per unit | **AED 172.00** / carton |
| Favourite | A heart, filled when the product is a favourite |
| Button | **+ ADD**, which becomes a **− 2 +** stepper once added |

- With an MOQ, "Min 2" shows under the price, and the first tap adds the minimum.
- Prices never look editable: no input boxes, no strike-through deals.

### Floating order bar

When the cart has items, a bar floats above the tabs: **"AED 1,843.80 · 12 items · View
cart →"**

---

## 4. Favourites

The products the client has hearted, shared by everyone on the account. Each can be added
to the cart from here. Empty: a short line explaining the heart.

---

## 5. Cart

**Header:** "My Cart" · "12 items · ready to submit"

| Section | Details |
| ------- | ------- |
| **Deliver to** | The chosen address. One address is picked automatically; with several and none picked, an orange "Select delivery address" row shows |
| **Items** | Photo, name, code · packing, "AED 172 / carton · fixed" with a lock, stepper, line total, remove |
| **Summary** | Subtotal · VAT (5%) · **Estimated total** |
| **Minimum order value** | Below AED 300 before VAT: "Add AED 45 more to place your order." |
| **Button** | **Place order →**, disabled until an address is chosen and the minimum is met |

- Under the button: "No payment now. Acme will confirm your order."
- **Empty cart:** "Your cart is empty. Add items from your approved products." with a
  **Browse products** button.
- **Offline:** "You're offline. Your cart is saved." The cart is never lost.

### Choose delivery address

A full screen listing the client's addresses: label, address line, area, site contact,
phone. Radio selection, with **Confirm delivery address** at the bottom, and a note:
"Need a new delivery point? Contact your account manager. Addresses are managed by Acme."

---

## 6. Order placed

A full-screen moment of confirmation:

- A large check mark
- **"Order placed"** · "Thanks, we've got your order."
- **YOUR REFERENCE: AC-841205**, large enough to read out over the phone
- The delivery address and estimated total
- **View my orders**

---

## 7. Orders

**Header:** "My Orders" · "{n} orders"

Each card shows the reference and status pill (Placed, Acknowledged, Delivered), the date,
item count and address, the first few items, and the estimated total. An order staff
revised is marked.

The **order detail** shows:

- A **status timeline** of the three steps, each with date and time
- The **SO number** once entered, easy to copy
- What changed, if staff revised the order when acknowledging it
- The delivery address
- Every item with quantity, price and line total
- Subtotal, VAT and estimated total

**Empty:** "No orders yet. Your orders will appear here."

### How the client hears about a change

- **Push notification** for every step: order received, confirmed, changed (an
  acknowledgement that revised the order), delivered. One per step, sent to every phone
  signed in to the account. Tapping one opens the order.
- The app refetches orders on a notification and on returning to the foreground.
- A revision also shows a **full-screen notice** once per device. Whether it was seen is kept
  on the phone only.

---

## 8. Account

| Item | Details |
| ---- | ------- |
| Profile card | Company initial, name, client code, email |
| Account details | Payment terms, account manager, and the credit limit if set, with "Over-limit and past-due accounts won't be processed" |
| Delivery addresses | Read-only. "Managed by Acme. To add or change an address, please contact us." |
| Order history | Opens the Orders tab |
| Contact Acme | The phone numbers, WhatsApp numbers and emails an Administrator set, in their order and with their labels, then working hours and office. Tap to call, open a WhatsApp chat or email |
| Sign out | Confirms, then returns to Sign in |

---

## Details that make it feel right

- **Fast.** Placeholder shapes while loading, never a blank screen.
- **Big touch targets.** People use this in busy kitchens, sometimes with gloves.
- **Every tap responds:** a slight press effect, and a gentle buzz on + ADD and Place order.
- **Numbers are always formatted:** "AED 1,843.80", never "1843.8".
- **Short, warm wording.** "We've got your order", not "Order submission successful".
