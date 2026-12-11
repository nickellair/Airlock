# Core Concepts

The building blocks of airlock. Every screen uses these.

---

## Client

A **business** that buys from Acme, such as a restaurant chain or a hotel. Never an individual.

| Detail | Example |
| ------ | ------- |
| Company name | Copper Pot Kitchen |
| Client code | GLC-B-0001: Acme's own customer number, exactly as Acme writes it |
| Primary contact (name, email, phone) | Store Manager · procurement@… · +971 … |
| Payment terms (just text) | 30 days from invoice |
| Account manager (Acme person) | Alex Morgan |
| Status | Active / Inactive |

Only Acme can create or change a client.

## Delivery address (branch)

A client can have **many** delivery addresses, one per branch or kitchen.

| Detail | Example |
| ------ | ------- |
| Label (short name) | Karama |
| Address line | Copper Pot Kitchen, Karama Branch, Receiving Dock |
| Area | Karama, Dubai, UAE |
| Site contact | Store Manager, Receiving |
| Phone | +971 4 555 0201 |

- Acme adds, edits and removes addresses. Clients can only pick from them.
- Every change is **kept in history**: what changed, who changed it and when.

---

## Product

An item Acme sells.

| Detail | Example |
| ------ | ------- |
| Name | Chicken Breast Skinless Boneless |
| Product code | PC-BRB |
| Division / section | Acme Frozen |
| Category | Poultry & Chicken |
| Packing | 10 x 1kg / carton |
| Unit (what you order in) | carton |
| Base price (AED) | 172.00 |
| Square photo | ✓ |
| Tag (optional) | Best seller · Premium · Chef's pick |
| Status | Active / Inactive |
| MOQ (optional) | 2 |

**How products are grouped:** Division → Category → Product.

> Acme Frozen → Poultry & Chicken → Whole Chicken

Inactive products are hidden from clients but kept in the system.

## Approved range

Each client has their **own list** of products they are allowed to order. This is the heart
of the product.

For each product on the list, Acme sets:

- **Client price.** The fixed price for *this* client (it can differ from the base price).
- **MOQ** (optional). Overrides the product's MOQ for this client.
- **Packing / unit.** Usually the same as the product, but Acme's sheets sometimes use a
  different packing for a client.

The same product can have **different prices for different clients**. Each client only ever
sees their own.

## Fixed price

- The price the client sees is final for ordering. They cannot edit it, negotiate it in the
  app, or ask the AI to change it.
- Only Acme staff can change it, in the Admin Panel.
- When a client places an order, the prices are **frozen on that order**. Changing a price
  later does not change past orders.

## MOQ (Minimum Order Quantity)

The smallest quantity a client may order of a product. It is optional.

- It can be set on the product (applies to everyone).
- It can be set per client (overrides the product's MOQ).
- If a client tries to order less, the app shows a friendly note and bumps the quantity up
  to the minimum. Example: "Minimum order for this item is 2 cartons."

---

## Cart and order

- The **cart** is the client's draft. They can change it freely.
- Placing the cart creates an **order**. Each order:
  - gets a **unique reference** (format `AC-` + 6 digits, e.g. `AC-841205`)
  - is tied to **one delivery address**
  - keeps a copy of each item's name, packing, price and quantity at that moment
- Money shown: **Subtotal**, **VAT (5%)** and **Estimated total**. Always call it
  *estimated*, because Acme's invoice is the final bill.
- There is no payment step. The button says **Place order**, not "Pay".

## Order journey (status)

Use these three names **everywhere**: customer app, admin panel, emails and AI. There
were four until Acme dropped Dispatched
([decision log, 10 Dec 2026](../decision-log/2026-12-10-three-order-statuses.md)).

| Status | What happened | Who does it | What Acme types in | Client sees |
| ------ | ------------- | ----------- | ---------------- | ----------- |
| 🟡 **Placed** | Client sent the order | Client | — | "Placed · waiting for Acme" |
| 🟢 **Acknowledged** | Acme accepted it | Acme staff | **SO number** (Acme's sales order) | Status + SO number |
| ✅ **Delivered** | Goods arrived | Acme staff | **Invoice number** | "Delivered" |

- Every change shows up in the client's app **straight away**, ideally with a notification:
  "Your order AC-841205 has been acknowledged."
- Every change is kept in the order's history (who, when).

## Reference numbers

| Number | Created by | Purpose |
| ------ | ---------- | ------- |
| Order reference (`AC-841205`) | The app, automatically | The client's receipt for their order |
| SO number (`AC-G-LSO/00012`) | Acme, typed in when acknowledging. Acme Gourmet's format: `AC-G-`, `ESO` or `LSO`, a slash and the number | Acme's internal sales order |
| Invoice number (digits) | Acme, typed in when delivering | Acme's internal invoice reference |

All three are searchable in the Admin Panel, and either Acme number an order carries can be
corrected later. The client sees the order reference and the SO number only. There are
no picklist or shipment numbers (decision log, 9 Sep 2026 D6, 27 Nov 2026 D1 to D4,
10 Dec 2026 D2, and the 10 Dec 2026 SO number entry).

---

## Announcements

Messages from Acme to clients: special offers, new products, holiday schedules.

- Title, short message, optional image.
- Sent to **all clients** or **selected clients**.
- Optional start and end date.
- Shown inside the Customer App (for example as a card on the home screen).

Example: **"5% off all Beef cuts this week."** "Discount applied by Acme at invoicing."

---

## People and access

### Client users

People at a client business who use the Customer App. They can only see and do things for
their own company.

### Acme staff

People at Acme who use the Admin Panel. Each has a **role**:

| Role | Typical job |
| ---- | ----------- |
| **Administrator** | Everything, including staff accounts, delivery addresses and client credit limits |
| **Sales** | Looks after clients: their details, their approved products and the prices they pay. Can also work orders |
| **Operations** | Works orders from Placed to Delivered. Nothing else unless a switch is turned on |

On top of the role, each person has **permission switches** that can be turned on or off:

- Manage Products
- Manage Clients
- Manage Pricing
- View Orders
- Update Order Status
- Manage Users

There are no custom roles. The final defaults are agreed with Acme at the start.

**Activity history.** For every staff member, record each sign-in: when, how (code or
password), which device or browser, and roughly where (location / IP).

---

## Signing in: email + one-time code

**Every sign-in, in both apps, works the same way:**

1. Enter your email.
2. airlock emails you a **6-digit code**.
3. Type in the code. You're in.

There are **no passwords in the Customer App**. In the Admin Panel a password is
**optional** (see below).

> This replaces the password-based sign-in described in the proposal (§2.1, §2.5, §3.1, §3.6).
> Where the proposal mentions temporary passwords, forced password changes or password
> resets, follow this page instead. An Administrator *can* reset a password; see
> [the decision](../decision-log/2026-11-26-admin-password-reset.md). There are still no
> temporary passwords and no forced changes.

### The code

- 6 digits, e.g. `482 913`.
- Works **once** and expires after **10 minutes**.
- "Resend code" becomes available after 30 seconds.
- After 5 wrong tries, the user must request a new code.
- Codes are only sent to emails Acme has registered. For any other email, show the same
  neutral message: "If this email has an airlock account, a code is on its way."

### Staying signed in

- **Customer App:** stays signed in on that phone until the user signs out (or after a long
  time without use, e.g. 30 days). Nobody should need a code every morning.
- **Admin Panel:** signs out automatically after a period of inactivity.

### Optional password (Admin Panel only)

- Any staff member *may* set a password from **My account** in the Admin Panel.
- Once set, the sign-in screen offers **"Use password instead"**. The code always still
  works.
- Forgot your password? Just sign in with a code, then change or remove it in My account.
- An Administrator can **remove** a staff member's password. That person then signs in with
  a code.
- An Administrator can **reset** a staff member's password by typing a new one twice. That
  person is signed out everywhere and emailed. They are not made to change it.

### Accounts at a glance

|  | Acme staff | Clients |
| - | -------- | ------- |
| Who creates the account | An Administrator | Acme staff |
| Invitation | Welcome email: "Sign in with this email" | Welcome email: "Sign in with this email" |
| Sign in with | Email + code, **or** email + password if they've set one | Email + code only |
| Forgot password | Not a problem: sign in with a code | No passwords |
| Auto sign-out | After inactivity | Only on sign out or after long disuse |
| Blocked when | Deactivated by an Administrator | Client set to Inactive by Acme |

## Emails

All emails come from Acme's own email address and carry Acme's logo, colours and footer.

| Email | When |
| ----- | ---- |
| Welcome / invitation | A staff or client account is created (can be re-sent) |
| Sign-in code | Someone asks for a code to sign in |
| Password set or changed | A staff member sets, changes or removes their optional password (a security notice) |
| Password reset | An Administrator resets a staff member's password (names who did it) |
