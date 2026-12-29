# Core concepts

The building blocks of the platform. Every screen uses these. The rules here belong to the
core. The examples, and values such as the currency, tax rate, minimum order value and
number formats, come from the food distribution pack (Acme Foods, fictitious). See
[Domain packs](07-domain-packs.md).

---

## Client

A **business** that orders, such as a restaurant group or a hotel. Never an individual, and
never a person below the business: everyone who signs in as a client signs in as the whole
business.

| Detail | Example |
| ------ | ------- |
| Company name | Copper Pot Kitchen |
| Client code | `GLC-B-0001` |
| Primary contact (name, email, phone) | Store Manager · procurement@copperpot.example · +971 4 555 0200 |
| Payment terms (free text) | 30 days from invoice |
| Account manager (a staff member) | Alex Morgan |
| Credit limit (optional) | A plain amount, shown to the client |
| Status | Active / Inactive |

- **Client code format:** three capital letters, a dash, one letter or digit, a dash and four
  digits. It is checked when staff create or edit a client and when a Clients import is
  checked. A client stored before the rule keeps working and is asked for a valid code the
  next time its details are saved. A code can be changed; orders, addresses, prices and
  sign-ins hang off the client, not the code.
- **Credit limit** is information, not a rule. The platform holds no balances, invoices or
  payments, so nothing blocks an order against it. Only an Administrator can set it.
- Only staff can create or change a client.

## Delivery address

A client can have **many** delivery addresses, one per outlet or kitchen. The record is
always called an **address**. "Branch" means the physical outlet, and survives only as a
column header that spreadsheets use.

| Detail | Example |
| ------ | ------- |
| Label (short name) | Karama |
| Address line | Copper Pot Kitchen, Karama Branch, Receiving Dock |
| Area | Karama, Dubai |
| Site contact | Store Manager, Receiving |
| Phone | +971 4 555 0201 |

- **Only an Administrator** adds, edits or removes addresses. Clients only pick from them.
- Every change is kept as a full snapshot, so an order always points at the exact address
  it was placed for.

---

## Product

An item in the catalogue.

| Detail | Example |
| ------ | ------- |
| Name | Chicken Breast Skinless Boneless |
| Product code | `PC-BRB` |
| Division | Acme Frozen |
| Category | Poultry & Chicken |
| Brand (optional) | As the source data gives it |
| Packing | 10 x 1kg / carton |
| Unit (what you order in) | carton |
| Base price | AED 172.00 |
| Square photo (optional) | Falls back to its category's image |
| Tag (optional) | Best seller · Premium · Chef's pick |
| MOQ (optional) | 2 |
| Status | Active / Inactive |

**Grouping:** Division → Category → Product. The list of divisions is read from the products
themselves, so a division exists while at least one product carries it.

Inactive products are hidden from clients but kept. An archived product leaves every
client's range at once, and past orders keep their own copy of it.

## Approved range

Each client has their **own list** of products they may order. This is the heart of the
platform.

For each product on the list, staff set:

- **Client price.** The fixed price for *this* client, which can differ from the base price.
- **MOQ** (optional). Overrides the product's MOQ for this client.
- **Packing and unit.** Usually the product's own, but a client's price sheet can use a
  different packing.

The same product can have different prices for different clients. Each client only ever
sees their own. Every change to a range (added, repriced, removed, or taken out by an
archive) is recorded with who, when, and the before and after.

## Fixed price

- The price a client sees is final. They cannot edit it, negotiate it in the app, or ask the
  assistant to change it.
- Only staff with **Manage Pricing** can change it.
- When an order is placed, its prices are **frozen on the order**. Changing a price later
  never changes an order already placed.
- Money is stored as integer fils (1 AED = 100 fils). Never a float.

## Minimums

- **MOQ (minimum order quantity)** is counted in units. It can be set on the product or per
  client. Asking for less raises the quantity to the minimum, with a note: "Minimum order
  for this item is 2 cartons."
- **MOV (minimum order value)** is one amount for every client, AED 300, measured on the
  subtotal **before VAT**. An order cannot be placed below it, and the cart shows the
  shortfall: "Add AED 45 more to place your order." It gates a client placing an order, not
  staff reducing one.

---

## Cart and order

- The **cart** is the client's draft. They can change it freely, and it survives closing the
  app and going offline.
- Placing the cart creates an **order**. Each order:
  - gets a **unique reference**: `AC-` and 6 digits, such as `AC-841205`
  - is tied to **one delivery address**
  - keeps a copy of each item's name, packing, price and quantity at that moment
- Money shown: **Subtotal**, **VAT (5%)** and **Estimated total**. Always *estimated*,
  because the final bill is issued outside the platform.
- There is no payment step. The button says **Place order**.

## Order lifecycle

Three statuses, with the same names everywhere: customer app, admin panel, notifications
and the assistant. The lifecycle and what each step asks for are defined once, in
`packages/contracts/src/order-status.ts`.

| Status | What happened | Who moves it there | What staff type | Client sees |
| ------ | ------------- | ------------------ | --------------- | ----------- |
| **Placed** | The client sent the order | Client | Nothing | Placed, waiting for confirmation |
| **Acknowledged** | Staff accepted it | Staff | **SO number** | Status and SO number |
| **Delivered** | Goods arrived | Staff | Nothing: one click | Delivered |

- Orders move one step at a time. There is no cancelled or rejected status.
- Every step is a line in the order's history: what, who and when.
- Every step sends the client a push notification (see
  [Customer app › Orders](03-customer-app.md#7-orders)).

### Revising an order while acknowledging it

When stock is short, staff may **reduce** a Placed order as part of acknowledging it: lower a
line's quantity or withdraw a line. Nothing else. A revision cannot raise a quantity, add a
line, substitute a product or change a price, and it cannot empty the order. Revising and
acknowledging are one action and one history entry, with the before and after of each line
and of the total.

The client is told three ways: a push notification ("Your order changed"), a full-screen
notice once per device, and a permanent account of the change on the order. Nothing
records whether the client read it.

## Reference numbers

| Number | Created by | Format | Purpose |
| ------ | ---------- | ------ | ------- |
| Order reference | The platform, at placement | `AC-841205` | The client's receipt |
| SO number | Staff, typed when acknowledging | `AC-G-`, `ESO` or `LSO`, a slash and digits, such as `AC-G-LSO/00012` | The distributor's internal sales order |

- One SO number belongs to one order. It can be corrected at any time, and each correction
  is a history line.
- The format is checked where a number is typed or imported, not where one is read, so an
  older number in another form still shows.
- Both are searchable in the admin panel, and the client sees both.
- There are no picklist, shipment or invoice numbers. An `invoiceNumber` column is kept in
  the database, empty and unused.

---

## Announcements

Messages from the distributor to clients, such as offers, new products or holiday
schedules: a title, a short message, an optional image, an audience (all clients or
selected ones) and optional start and end dates.

> **Not built yet.** The customer app shows announcement cards from its fixture data. There
> is no admin screen and no API for creating them.

## Favourites

A client can mark any product in their range as a favourite and find it in the app's
Favourites tab. Favourites belong to the **client account**, so everyone signed in as that
client, on any phone, shares one list. A product that leaves the range drops out of the list
and returns if it comes back.

## Contact details

How clients reach the distributor's people: up to twelve labelled phone numbers, WhatsApp
numbers and email addresses in a set order, plus working hours and an office address. One
set serves every client. An Administrator sets them in the admin panel, and the app and the
assistant read them, so a change needs no app release.

---

## People and access

### Client users

People at a client business who use the customer app. They see and do things for their own
company only.

### Staff

People at the distributor who use the admin panel. Each has a **role**, defined in
`packages/contracts/src/staff.ts`:

| Role | Starting point |
| ---- | -------------- |
| **Administrator** | Everything, including staff accounts, delivery addresses, client credit limits and contact details |
| **Sales** | Looks after clients: their details, approved products and prices. Can also work orders |
| **Operations** | Works orders from Placed to Delivered, and nothing else unless a switch is turned on |

A role sets the starting **permission switches**, which can then be changed per person:

- Manage Products
- Manage Clients
- Manage Pricing
- View Orders
- Update Order Status
- Manage Users

**Division access.** Each staff member can be limited to particular divisions. Everyone starts
with all divisions, including ones added later. A closed division's products are hidden
from that person everywhere the catalogue appears, and they cannot change them or the ranges
that hold them. Clients and orders are not affected, because an order is worked as a whole.
An Administrator always has every division.

There are no custom roles.

### Sign-in history

Every sign-in attempt is recorded: when, how (code or password), whether it succeeded, the
device or browser, and the IP address. A location column exists but stays empty; no
third-party lookup is used to fill it.

Every change a staff member makes to an order, an address or a range is tied to the session,
device and address it was made from.

---

## Signing in: email and one-time code

**Every sign-in, in both apps, works the same way:**

1. Enter your email.
2. The platform emails a **6-digit code**.
3. Type the code. You're in.

There are **no passwords in the customer app**. In the admin panel a password is optional.

### The code

- 6 digits, such as `482 913`.
- Works **once** and expires after **10 minutes**.
- "Resend code" is available after 30 seconds.
- After 5 wrong tries, a new code must be requested.
- Codes are only sent to registered emails. Any other email gets the same neutral message:
  "If this email has an airlock account, a code is on its way."

### Staying signed in

- **Customer app:** stays signed in on that phone until the user signs out, or after a long
  time unused.
- **Admin panel:** signs out automatically after a period of inactivity.

### Optional password (admin panel only)

- Any staff member may set a password from **My account**. The sign-in screen then offers
  "Use password instead". The code always still works.
- Forgot it? Sign in with a code, then change or remove it in My account.
- An Administrator with Manage Users can **remove** another staff member's password (they then
  sign in with a code) or **reset** it by typing a new one twice. A reset signs the person out
  everywhere and emails them, naming who did it. They are not forced to change it. Neither
  action is offered on your own account.

### Accounts at a glance

|  | Staff | Clients |
| - | ----- | ------- |
| Who creates the account | An Administrator | Staff |
| Invitation | Invitation email: "Sign in with this email" | None yet (see below) |
| Sign in with | Email and code, or email and password if set | Email and code only |
| Auto sign-out | After inactivity | Only on sign-out or long disuse |
| Blocked when | Deactivated | Client set to Inactive |

> **Not built yet:** a welcome email for clients. Staff get an invitation when their account
> is created and can be sent it again; clients currently get nothing until they request a
> code.

## Emails

All emails carry the pack's branding. Mail goes through the `MailSender` port: logged to the
console by default, or sent over SMTP when `SMTP_URL` is set (Mailpit locally).

| Email | When |
| ----- | ---- |
| Invitation | A staff account is created, or the invitation is re-sent |
| Sign-in code | Someone asks for a code |
| Password changed | A staff member sets or changes their own password |
| Password removed | A password is removed |
| Password reset | An Administrator resets a staff member's password, naming who did it |

There are no order emails. Clients hear about orders through push notifications.
