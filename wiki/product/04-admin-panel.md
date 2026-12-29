# Admin panel

The web app staff use on a laptop. Next.js, server-rendered: the browser never calls the
API directly. Wording below is the food pack's.

The panel also carries its own help pages for staff, under **Docs** in the account menu.
Their source is `codebase/apps/admin/src/content/docs/`.

## Layout

- **Left sidebar:** Dashboard · Orders (badge: orders waiting for acknowledgement) · Clients ·
  Products · Users · Contact details, with the signed-in user's card at the bottom. Its menu
  opens **My account** and **Docs**, and has Sign out.
- **Top bar:** page title · **Search anything (⌘K)** · theme switch · user menu.
- Staff only see the menu items and buttons their permissions allow.

---

## 1. Sign in (email and code, password optional)

**Step 1: Email.** "Sign in to airlock Admin" · work email · **Send code**

**Step 2: Code.** "We sent a 6-digit code to sam@acmefoods.example" · 6 code boxes (paste
works; signs in on the 6th digit) · "Resend code" after 30 seconds · "Use a different email"

**Optional password.** "Use password instead" on step 1 leads to email and password. It only
works for staff who have set one; others see "You haven't set a password yet. Sign in with a
code." There is no self-service "forgot password": sign in with a code, or ask an
Administrator to reset it.

- No sign-up. Staff accounts are created in **Users** by an Administrator.
- Staff are signed out after a period of inactivity.
- Every sign-in attempt is recorded.

---

## 2. Dashboard

"Good morning, Sam" and the date.

| Block | Content |
| ----- | ------- |
| **Key numbers** | Orders today · Orders this week · Waiting for acknowledgement · Active clients · Total products |
| **Recent orders** | Newest first: reference, client, address, total, status. "View all →" |
| **Catalogue snapshot** | Per division: products, active and inactive |
| **Quick actions** | Onboard client · Add product · Acknowledge orders (Orders filtered to Placed) |

Figures respect division access: a person limited to some divisions sees only their
catalogue figures.

---

## 3. Orders

The order book, where most of the daily work happens.

- Search by reference, client or SO number. Filter by status and client.
- **Export** and **Import references** (see [Import and export](#8-import-and-export)).

**Columns:** Reference · Client · Address · Date · Items · Est. total · SO · Status · Next step

A number not entered yet shows as a dash. Placed rows stand out: they are the to-do list.

The **Next step** column offers the one action each row's status allows: **Acknowledge
order** on a Placed row (opens a dialog for the SO number) and **Mark as delivered** on an
Acknowledged row (one click, no dialog). Delivered rows show nothing.

### Order panel (click a row)

A panel slides in from the right:

1. **Header:** AC-841205 · Copper Pot Kitchen · Karama · 16 Jun 2026 · status pill
2. **Next step**, the same action as the table:

   | Current status | Button | Asks for |
   | -------------- | ------ | -------- |
   | Placed | **Acknowledge order** | SO number, and optionally a revision |
   | Acknowledged | **Mark as delivered** | Nothing |

   Acknowledging a Placed order can also **revise** it: lower quantities or withdraw
   lines, never add, raise or reprice, and never empty the order. See
   [Core concepts › Revising an order](02-core-concepts.md#revising-an-order-while-acknowledging-it).
3. **Reference numbers:** the SO number, correctable at any time.
4. **Delivery address**, as it was when the order was placed.
5. **Items:** photo, name, code, quantity × price, line total, then Subtotal, VAT (5%) and
   Estimated total. **Copy order details** opens a dialog with six tab-separated columns
   ready to paste into an ERP sales order: Type (always `item`), Item No., Item
   Description, Unit of Measure (as ERP unit codes such as CTN, PCS, KG), Quantity and Unit
   Price (the frozen line price).
6. **History:** every step, correction and revision, with who and when. For example
   "Acknowledged by Sam · 16 Jun, 10:42".

Every change reaches the client's app straight away, with a push notification.

---

## 4. Clients

**List:** search · status filter · **Onboard client** · **Import** · **Export**

**Columns:** Client (initial, name, email) · Code · Contact · Approved products · Addresses ·
Status

### Onboard a client (step-by-step window)

| Step | Fields |
| ---- | ------ |
| 1. Business | Company name\*, client code\* (unique, in the client code format), contact name, email\*, phone |
| 2. Account | Payment terms, account manager (a staff member) |
| 3. Delivery | One or more addresses: label\*, address line\*, area, site contact, phone |
| 4. Review | Everything, then **Create client** |

Afterwards: "Client created. Next: add their approved products." with a button to the
Approved products tab.

### Client page

Header: initial, name, code, and an Active / Inactive toggle (inactive clients cannot sign
in). Four tabs:

**Details.** Every onboarding field, editable. The **credit limit** is here too: an
Administrator can set, change or clear it; everyone else sees it read-only.

**Addresses.** Address cards with Edit and Remove, **Add address**, **Import** and
**Export**, for Administrators only. **History** lists every add, edit and remove with who
and when; old versions are never lost.

**Approved products** (the most important tab)

- Table: photo · name · code · packing · **client price** · MOQ · remove. Price and MOQ are
  edited in the table, with a "Custom" badge when the price differs from the base price.
- **Add products** opens a two-step window:
  1. **Select:** search the whole catalogue, grouped by division and category, 50 at a time
     with Previous and Next. Ticks are kept while paging. Products already approved are
     hidden.
  2. **Review prices:** each item starts at its base price. Change any price or MOQ, then
     **Add {n} products**.
- **Import prices** and **Export**: this client's whole price list at once.
- **History:** every product added, repriced or removed, with who, when, before and after,
  and the import it came from when it came from one.

**Orders.** This client's orders, opening the same order panel.

---

## 5. Products

- Division tabs: All and one per division, each with a count
- Search by name or code. Filter by category, unit and status
- **Add product** · **Import** · **Upload photos** · **Export**

**Columns:** Photo · Name · Division · Code · Category · Packing · Unit · Base price ·
Status · Clients (how many have it approved)

### Product panel (add or edit)

**Details tab**

- Photo, name, code, division, category, packing, unit, base price and status. A new
  division name can be typed here, which is how a division is created. Brand, tag and MOQ
  come in through the Products import.
- **Photo:** click it, choose a file, drag and zoom inside a square frame, review the
  result exactly as it will be saved, then keep it. Every photo ends up square.
- There is no Remove button. A product is switched to **Inactive**, which hides it from
  clients; past orders keep their own copy.

**Client access tab.** Which clients can order this product and at what price, for example
"Range: AED 160 to AED 172". A client opens their page.

---

## 6. Users (staff)

**List:** name · email · role · status · last sign-in · **Add user** · **Export**

**Add user:** name, work email, role. They get an invitation email ("Sign in with this
email"). No password is needed.

### User panel

- **Name and email** (editable)
- **Role:** Administrator, Sales or Operations, each with its one-line description
- **Permission switches:** Manage Products · Manage Clients · Manage Pricing · View Orders ·
  Update Order Status · Manage Users
- **Divisions:** "All divisions, including new ones", or one switch per division. A
  restricted account keeps at least one. Not offered for Administrators, who always have all
- **Active** toggle. Deactivated staff cannot sign in. Asks to confirm, and you cannot
  deactivate yourself
- **Password:** "Set" or "Not set". An Administrator can **Remove password** or **Reset
  password** (new password typed twice; the person is signed out everywhere and emailed).
  Not offered on your own account
- **Resend invitation**
- **Sign-in history:** date and time · method · device or browser · IP · **Export**

---

## 7. Contact details

What the app's **Contact Acme** screen and the assistant show clients. Every staff member can
open it; only an Administrator can change it.

- **Heading** and **subheading** for the top of Contact Acme
- **Ways to reach Acme:** up to twelve phone numbers, WhatsApp numbers and email addresses,
  each with a label ("Orders desk"), in the order the app lists them. Numbers are in
  international format. A WhatsApp row has **Test in WhatsApp** to check it opens the right
  chat before saving
- **Working hours** and **office** (left empty, the app hides the row)
- A live preview of the app's screen beside the form, and who saved last

The app shows a change the next time Contact Acme is opened.

---

## 8. Import and export

The platform has no ERP link, so spreadsheets are how data moves in and out in bulk. **One
flow, used everywhere.**

### Where you can import and export

| Place | Import does | Export gives | Rows matched by |
| ----- | ----------- | ------------ | --------------- |
| **Products** | Adds new products, updates existing ones | The product list | Product code |
| **Product photos** | Uploads many photos at once; the file name is the product code (`PC-BRB.jpg`) | None | Product code |
| **Clients** | Adds or updates clients (bulk onboarding) | The client list | Client code |
| **Delivery addresses** | Adds or updates addresses, for all clients or one | All addresses | Client code + label |
| **Approved products and prices** | Sets each client's range, price and MOQ, for all clients or one | Every client's price list | Client code + product code |
| **Price sheet** | Reads a workbook with one tab per client in the pack's own price-sheet layout | None | Tab, then product code |
| **Orders** | **Updates SO numbers only** | The order book, one row per order or per item | Order reference |
| **Users** | None | Staff list | None |
| **Sign-in history** | None | Who signed in, when, how and from where | None |

**Price sheets.** Distributors often keep each client's prices as one tab per client in a
workbook. The price-sheet import reads that layout: the tab name suggests the client and
staff confirm it in the preview (a tab with no matching client must be assigned or left
out). Columns are CODE (or "ACME PRODUCT CODE") · PRODUCT · UOM (the packing, such as
"1X20KG") · PRICE (or "PRICE AS PER UOM") · REMARKS (the unit, such as KG, PC, BAG). Messy
values are cleaned: spaces trimmed, long decimals rounded to 2 places.

### How every import works

1. **Download template:** a spreadsheet with the right columns and example rows.
2. **Upload** an Excel (.xlsx) or CSV file.
3. **Preview.** Nothing is saved yet. Rows are grouped, with counts:
   - **New**: will be added
   - **Updated**: already exists; changed cells shown old → new
   - **No change**: identical, skipped
   - **Needs attention**: something is wrong, with a plain reason ("Price is missing",
     "Unknown client code", "Email already used by another client"). Skipped, never guessed
4. **Confirm.** A result such as "Added 120 · Updated 34 · Skipped 3", then **Download
   skipped rows** to fix and re-upload.
5. **History:** past imports with file name, who, when and the result.

### Import rules

- **Imports never delete anything.** Removing is always done on screen.
- **Forgiving:** any column order, extra columns ignored, spaces trimmed, case ignored,
  "1x20kg" = "1 x 20kg", prices with or without the currency. Old columns that no longer
  exist (shipment number, invoice number) are accepted and ignored.
- **New categories** under a known division are created automatically and shown in the
  preview. An unknown division needs attention.
- **Division access applies:** rows for a division you cannot see are held back with the
  reason.
- **Permissions apply:** importing prices needs Manage Pricing, for example.
- **Orders import:** filling an SO number moves a Placed order to Acknowledged and notifies
  the client. An SO number can be corrected. An import never marks an order delivered, and
  never changes items or prices.

### Product photos upload

1. Drop many photos at once (JPG or PNG).
2. Each is matched to a product code by file name and cropped square.
3. The preview shows matched photos (each crop adjustable), unmatched files, and products
   that already have a photo (replace or keep).
4. **Confirm.**

### How every export works

- **Export** → **Excel** or **CSV** → **This view** (current search and filters) or
  **Everything**.
- Columns match the import template, so you can export, edit and import back.
- File names are clear: `airlock-orders-2026-10-11.xlsx`. Dates are readable and money is
  plain numbers.

---

## 9. My account (every staff member)

- Name, email and role (read-only)
- **Theme:** Light · Dark · Semi-dark
- **Password (optional):** set, change or remove. Each change sends a security email
- **My sign-in history** (last 20)

---

## Everywhere in the panel

**Global search (⌘K / Ctrl+K).** One box, results grouped: Pages · Clients (name or code,
for staff with Manage Clients) · Orders (reference or SO number) · Products (name or code,
within your divisions). Arrow keys and Enter.

**Themes.** Light · Dark · Semi-dark (green sidebar, light content). Remembered per person.

**Small things that matter:** confirm before deleting anything, a short "Saved" after every
change, and a helpful empty state on every table.

---

## Not built yet

- **Announcements:** no screen and no API. The customer app shows fixture cards.
- **Welcome emails for clients**, and a bulk "Send welcome emails" action.
- **Manage sections:** renaming and reordering divisions and categories.
- **A date-range filter** on the order book.
- **A price-jump warning** in the prices preview, for a price that changes by more than 20%.
