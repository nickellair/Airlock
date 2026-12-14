# Admin Panel

The web app Acme staff use on a laptop. The prototype's **Admin console** shows the look and
the core screens; this page describes the complete version.

## Layout

- **Left sidebar** (deep green):
  - Dashboard
  - Orders (gold badge = orders waiting for acknowledgement)
  - Clients
  - Products
  - Announcements
  - Users
  - Signed-in user card at the bottom (opens **My account**, and has Sign out)
- **Top bar:** page title and subtitle · 🔍 **Search anything (⌘K)** · theme switch · user menu
- Staff only see menu items and buttons their permissions allow.

---

## 1. Sign in (email + code, password optional)

**Step 1: Email.** "Sign in to airlock Admin" · Work email · **Send code**

**Step 2: Code.** "We sent a 6-digit code to sam@acmefoods.example" · 6 code boxes (paste
works; signs in on the 6th digit) · "Resend code" (after 30 s) · "Use a different email"

**Optional password.** A small link on step 1: **"Use password instead"** → email +
password → **Sign in**.

- This only works for staff who have set a password in My account. Others see: "You haven't
  set a password yet. Sign in with a code."
- Forgot your password? Sign in with a code instead, or ask an Administrator to reset it.
  There is no self-service "forgot password" flow.

Rules:

- No sign-up. Staff accounts are created in **Users** by an Administrator.
- Staff are signed out automatically after a period of inactivity.
- Every sign-in is recorded (see Users → Sign-in history).

---

## 2. Dashboard

"Good morning, Sam" plus the date.

| Block | Content |
| ----- | ------- |
| **Key numbers** (cards) | Orders today · Orders this week · Waiting for acknowledgement · Active clients · Total products |
| **Recent orders** | Latest orders (newest first): reference, client, branch, total, status. "View all →" |
| **Catalogue snapshot** | Per division: number of products, active vs inactive |
| **Quick actions** | + Onboard client · + Add product · Acknowledge orders (opens Orders filtered to *Placed*) |

---

## 3. Orders

The order book. This is where Acme works every day.

**Top:**

- Search box: reference, client, SO, picklist or invoice
- Filters: Status · Client · Date range
- **Export** · **Import references** (see [Import & export](#9-import--export))

**Table columns:** Reference · Client · Branch · Date · Items · Est. total · SO · Picklist ·
Invoice · Status

Show "—" for numbers not entered yet. The *Placed* rows should stand out. They are the
to-do list.

### Order panel (click a row)

A panel slides in from the right:

1. **Header:** AC-841205 · Copper Pot Kitchen · Karama · 16 Jun 2026 · status pill
2. **Next step button.** It changes with the status:

   | Current status | Button | Asks for |
   | -------------- | ------ | -------- |
   | Placed | **Acknowledge order** | SO number |
   | Acknowledged | **Mark as delivered** | Invoice number |

   The orders table has a **Next step** column offering the same button on each row.

3. **Reference numbers:** SO and invoice. These can be corrected at any time.
4. **Delivery address**, as it was when the order was placed.
5. **Items:** photo, name, code, qty × price, line total. Then Subtotal, VAT (5%) and Estimated total.
6. **History:** every change, who made it and when. Example: "Acknowledged by Sam · 16 Jun, 10:42".

Every change shows up in the client's app straight away.

---

## 4. Clients

**List:** search · status filter · **+ Onboard client** · **Import** · **Export**

**Columns:** ☐ select · Client (initial + name + email) · Code · Contact · Approved products ·
Addresses · Status · Invited?

**Bulk action** (tick clients): **Send welcome emails**.

### Onboard a client (step-by-step window)

| Step | Fields |
| ---- | ------ |
| 1. Business | Company name\*, Client code\* (must be unique), Contact name, Email\*, Phone |
| 2. Account | Payment terms (e.g. "30 days"), Account manager (pick an Acme staff member) |
| 3. Delivery | One or more addresses: label\*, address line\*, area, site contact, phone. "+ Add another" |
| 4. Review | Summary of everything. Tick-box **"Send welcome email now"** (on by default). **Create client** |

After creation:

- The client gets a branded welcome email: "You're invited to airlock. Download the app
  and sign in with this email." No password is involved.
- Show "Client created. Next: add their approved products." with a button straight to the
  Approved products tab.

### Client page

Header: initial, name, code, status (Active / Inactive toggle; inactive clients can't sign
in). Four tabs:

**Details.** All onboarding fields, editable. Plus a **Resend welcome email** button.

**Addresses**

- Address cards with Edit and Remove. **+ Add address** · **Import** · **Export**
- **History** link: every add, edit and remove, with who and when. Old versions are never lost.

**Approved products** (the most important tab)

- Table: photo · name · code · packing · **client price (AED)** · MOQ · remove
- Price and MOQ can be edited right in the table. Show a small "Custom" badge when the price
  differs from the product's base price.
- **+ Add products** opens a two-step window:
  1. **Select:** search the full catalogue (grouped by division › category). Tick as many as
     you like. Products already approved are hidden.
  2. **Review prices:** each item is pre-filled with its base price. Change any price or MOQ.
     **Add {n} products**.
- **Import prices** · **Export**: load or download this client's whole price list at once.

**Orders.** This client's orders. Clicking one opens the same order panel as on the Orders page.

---

## 5. Products

**Top:**

- Division tabs: All · Acme Frozen · Acme Gourmet (each with a count)
- Search: name or code
- Filters: Category · Unit · Status (active/inactive) · Price range
- **+ Add product** · **Import** · **Upload photos** · **Export** · **Manage sections**

**Table columns:** Photo · Name · Division · Code · Category · Packing · Unit · Base price ·
Status · Clients (how many clients have it approved)

### Product panel (add or edit)

**Details tab**

- Fields: Photo, Name, Code, Division, Category, Packing, Unit (carton, bag, piece…), Base
  price (AED), Tag (optional, e.g. "Best seller"), MOQ (optional), Active toggle.
- **Photo upload with a built-in square crop.** The user drags or zooms to frame the product.
  Every photo ends up square, so the catalogue always looks tidy.
- **Remove product** (at the bottom, in red). It asks to confirm. Past orders keep their copy
  of the product. Tip in the confirm box: "Only want to hide it? Switch it to Inactive instead."

**Client access tab.** Which clients can order this product and at what price.
Example: "Range: AED 160 – AED 172". Clicking a client opens their page.

### Manage sections

Add, rename and reorder **divisions** and their **categories**. The order you set here is the
order clients see in the app.

---

## 6. Announcements

**List:** title · audience · dates · status (Scheduled / Live / Ended) · **+ New announcement**

**Create / edit:**

- Title (e.g. "5% off all Beef cuts")
- Message
- Image (optional)
- Audience: **All clients** or **Selected clients** (searchable multi-select)
- Show from / until (optional)
- **Live preview** of how the card will look in the app

---

## 7. Users (Acme staff)

**List:** name · email · role · status · last sign-in · **+ Add user** · **Export**

**Add user:** name, work email, role → they get an invitation email ("Sign in with this
email"). No password is needed.

### User panel

- **Name and email** (editable)
- **Role:** Administrator / Sales / Operations
- **Permission switches** (on/off): Manage Products · Manage Clients · Manage Pricing · View
  Orders · Update Order Status · Manage Users
- **Active** toggle (deactivated users can't sign in)
- **Password:** shows "Set" or "Not set". If set, an Administrator can **Remove password**
  (the person then signs in with a code). An Administrator can also **Reset password**:
  "New password" and "Confirm password", typed in a dialog. The person is signed out
  everywhere and emailed. Not offered on your own account.
- **Resend invitation**
- **Sign-in history:** date and time · method (code / password) · device / browser ·
  approximate location · IP · **Export**

Ask "Are you sure?" before deactivating someone. Never allow deactivating yourself.

### Contact details

Sets what the app's **Contact Acme** screen and the Acme Assistant show (decision log, 11 Dec
2026). Every staff member can open it; only an Administrator can change it.

- **Heading** and **subheading** at the top of Contact Acme
- **Ways to reach Acme:** up to twelve phone numbers, WhatsApp numbers and email addresses,
  each with a label ("Orders desk"), in the order the app lists them. A WhatsApp row has
  **Test in WhatsApp** to check the number opens the right chat before saving
- **Working hours** and **office** (left empty, the app hides the row)
- A preview of the app's screen beside the form, updated as you type, and who saved last

The app shows a change the next time Contact Acme is opened. No app release is needed.

---

## 8. My account (every staff member)

Opened from the user card in the sidebar.

- Name, email, role (read-only; changed by an Administrator)
- **Theme:** Light · Dark · Semi-dark
- **Password (optional):** Set a password · Change password · Remove password. Each change
  sends a security email ("Your airlock password was changed").
- **My sign-in history** (last 20)

---

## 9. Import & export

Acme lives in Excel, and airlock has no ERP link. Import and export save hours of typing.
**One flow, used everywhere.**

### Where you can import and export

| Place | Import does | Export gives | Rows matched by | Columns |
| ----- | ----------- | ------------ | --------------- | ------- |
| **Products** | Adds new products, updates existing ones | The product list | Product code | Code · Name · Division · Category · Packing · Unit · Base price · Tag · MOQ · Status |
| **Product photos** | Uploads many photos at once; the file name is the product code (`PC-BRB.jpg`) | — | Product code | — |
| **Clients** | Adds or updates client accounts (bulk onboarding) | The client list | Client code | Client code · Company name · Contact name · Email · Phone · Payment terms · Account manager email · Status |
| **Delivery addresses** | Adds or updates branches (all clients, or one client from their page) | All addresses | Client code + Label | Client code · Label · Address line · Area · Site contact · Phone |
| **Approved products & prices** | Sets which products each client can order, at what price and MOQ (all clients from Clients, or one client from their tab) | Every client's price list | Client code + Product code | Client code · Product code · Client price · MOQ · Packing · Unit |
| **Orders** | **Updates reference numbers only** (SO, picklist, invoice), e.g. copied from Acme's ERP | The order book (one row per order, or one row per item) | Order reference | Order reference · SO number · Picklist # · Invoice # |
| **Users** | — | Staff list | — | — |
| **Sign-in history** | — | Who signed in, when, how, from where | — | — |

> **Acme's own price-sheet format must also import.** Acme already keeps client price lists in
> Excel (example: `prototype/data/CUSTOMER SAMPLE.xlsx`, with Copper Pot Kitchen, Saltwater
> Fish Bar and Harbour Lane Cafe):
>
> - **One tab per client**, and the tab name is the client's name. In the preview, Acme confirms
>   which client each tab belongs to.
> - Columns: **CODE** (or "ACME PRODUCT CODE") · **PRODUCT** · **UOM** (= packing, e.g.
>   "1X20KG") · **PRICE** (or "PRICE AS PER UOM") · **REMARKS** (= unit, e.g. KG, PC, BAG).
> - Values can be messy: extra spaces, long decimals (2.5646…). Clean them up and round
>   prices to 2 decimals.

### How every import works

1. **Download template.** An Excel file with the right columns and 2 example rows.
2. **Upload** a filled-in Excel (.xlsx) or CSV file. Drag-and-drop or browse.
3. **Preview.** Nothing is saved yet. Rows are sorted into groups, with counts:
   - 🟢 **New**: will be added
   - 🔵 **Updated**: already exists; changed cells are highlighted (old → new)
   - ⚪ **No change**: identical, will be skipped
   - 🟠 **Needs attention**: something's wrong, with a plain reason ("Price is missing",
     "Unknown client code C-CPK-002", "Email already used by another client"). These rows
     are skipped.
4. **Confirm import.** You see a result: "Added 120 · Updated 34 · Skipped 3". Then
   **Download skipped rows** to fix and re-upload.
5. **Import history.** Each import window lists past imports: file name, who, when and the
   result.

### Import rules

- **Imports never delete anything.** Removing is always done on screen, on purpose.
- **Forgiving:** any column order, extra columns ignored, spaces trimmed, upper/lower case
  doesn't matter, "1x20kg" = "1 x 20kg", prices with or without "AED".
- **New categories** under a known division are created automatically (shown in the
  preview). An unknown division needs attention.
- **Price safety:** in the prices preview, flag any price that changes by more than 20%
  ("AED 172 → AED 17.20. Typo?").
- **Clients import:** a tick-box "Send welcome emails now" (off by default), so Acme can set
  everything up first and invite later.
- **Orders import:** filling the SO moves a *Placed* order to *Acknowledged*. Invoice
  numbers can be filled or corrected, but an import never marks an order delivered.
  Items and prices can never be changed by import. Clients see the updates straight away.
- **Permissions apply:** for example, importing prices needs *Manage Pricing*.
- Handles thousands of rows, with a progress bar.

### Product photos upload

1. Drop many photos at once (JPG / PNG).
2. Each one is matched by file name to a product code. Each is auto-cropped square.
3. The preview grid shows matched photos (click one to adjust its crop), plus **Unmatched
   files** and **Products that already have a photo** (choose to replace or keep).
4. **Confirm**.

### How every export works

- The **Export** button → choose **Excel** or **CSV** → **This view** (current search and
  filters) or **Everything**.
- The columns are the same as the import template, so you can **export → edit in Excel →
  import back**.
- File names are clear: `airlock-orders-2026-10-11.xlsx`.
- Dates are readable (11 Oct 2026) and money is plain numbers in AED.

---

## Everywhere in the panel

**Global search (⌘K / Ctrl+K).** One box that finds anything. Results are grouped:

| Group | Type this… |
| ----- | ---------- |
| Pages | "users", "dashboard" |
| Clients | name or client code |
| Orders | order reference, SO number or invoice number |
| Products | name or product code |

Move with the arrow keys and press Enter to open.

**Themes.** Light · Dark · Semi-dark (green sidebar with light content). Switch from the top
bar or My account; it's remembered for each person.

**Small things that matter:**

- Confirm before deleting anything.
- Show a short "Saved" message after every change.
- Show a helpful empty state on every table, e.g. "No orders match these filters."
