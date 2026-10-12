# airlock: Development Proposal

**Prepared for:** Acme Foods, Dubai
**Date:** 19 August 2026
**Version:** 2.0

> This is the scope we sent to Acme and Acme accepted. It is the promise. Everything in
> Sections 2 to 4 must be built; anything not listed is out of scope.
>
> **Updated since sending:** all sign-ins are now **email + one-time code**. There are no
> passwords in the Customer App; in the Admin Panel a password is optional. Where this
> document mentions temporary passwords, password resets or changing passwords, follow
> [product/02-core-concepts.md](product/02-core-concepts.md#signing-in-email--one-time-code).
> Import/export has also been extended beyond products
> ([Admin Panel §9](product/04-admin-panel.md#9-import--export)).

---

## 1. Overview

airlock is a closed ordering system between Acme Foods and its onboarded clients. It
replaces ordering over WhatsApp and email with a clean, simple tool that streamlines Acme's
internal logistics.

The solution has **two parts**:

| Product                          | Users                  | Purpose                                                      |
| -------------------------------- | ---------------------- | ------------------------------------------------------------ |
| **Customer App** (Android + iOS) | Acme's onboarded clients | Browse their approved range and place orders at fixed prices |
| **Admin Web Panel**              | Acme staff               | Manage products, clients, pricing, users and orders          |

**Core principles (agreed):**

- Fully closed system, with no self-registration and no public catalog.
- Clients only see products approved for them, at prices fixed by Acme. Prices can only ever
  be changed by Acme.
- Orders are a repository. The app does not integrate with the ERP; Acme enters reference
  numbers manually.
- No payment collection of any kind inside the app.

The Customer App will be delivered on **both Android and iOS** from day one.

The client has approved the 1st prototype of the Customer App. This proposal defines the
full scope of what will be built for the production release.

---

## 2. Admin Web Panel

A responsive web application for Acme's internal team.

### 2.1 Sign-in & Passwords

- Sign in with email and password.
- Users are created from User Management (no self sign-up).
- When an admin creates a user, the system generates a temporary password.
- On first login, the user is forced to set their own password.
- Password resets are admin-initiated only. A user cannot reset their own password; they
  request it, and an admin issues a new temporary password.
- Standard session handling (auto-logout on inactivity, secure password storage).

### 2.2 User Management, RBAC & Activity Tracking

- Create, edit, activate and deactivate internal users.
- Fixed, pre-defined roles ship with the product (for example Administrator, Sales,
  Operations). There is no custom role creation.
- Per-user permission toggles. For each user you can enable or disable individual
  permissions on top of their role. The structure is simple and flat under the hood.
- Example permissions: Manage Products, Manage Clients, Manage Pricing, View Orders, Update
  Order Status, Manage Users.
- User activity tracking. For each internal user we record login history: when they logged
  in and from where (device or browser and approximate location or IP), so Acme has a clear
  audit trail of who accessed the panel.

### 2.3 Products

Products are organised under Product Sections and Divisions (for example Acme Frozen, Acme
Gourmet, Acme Pantry).

- Create and manage product sections and the products within them.
- Each product carries the details already used in the prototype and data: name,
  section/division, product code, packing (for example "10 x 1kg / carton"), ordering unit
  (carton, bag or piece), base price (AED), category, image, tag (optional, such as "Best
  seller"), and active/inactive status.
- Add, edit and remove products at any time.
- Image cropper built in. Product images are cropped to a square on upload for a consistent
  catalog look.
- Products table with:
  - Global search (by name or code).
  - Filters: Section/Division, Category, Unit, Status (active/inactive), and Price range.

### 2.4 Bulk Excel Import & Exports

- Upload products in bulk from an Excel sheet. The import flow is designed to be easy and
  forgiving. Acme downloads a ready-made template, fills it in, uploads it, and sees a clear
  preview with validation (what will be added, what will be updated, and any rows that need
  attention) before confirming. This lets Acme onboard large product ranges quickly instead
  of one by one.
- Exports are available across the panel. Anywhere there is a table (products, clients,
  orders, users), the data can be exported to Excel or CSV for Acme's own use.

### 2.5 Client Onboarding

Clients are onboarded manually by Acme (after Acme's own credit and approval process).

**Details collected per client:**

- Company name and client code
- Primary contact name, email, phone
- Payment terms (text, for example "30 days") and account manager
- One or more delivery addresses (see below)
- Approved products with fixed prices (see 2.6)

**Client login (same pattern as admin onboarding):**

- Client accounts are created by Acme; a temporary password is generated.
- On first login the client sets their own password.
- Clients can log in with email and password, and additionally via email OTP (one-time
  code) as a convenience.
- A "Forgot Password" link is available to clients, which sends a password-reset email.

**Multiple addresses (with versioning):**

- One client can have multiple delivery addresses.
- Addresses can be added, edited, and removed.
- Address change logs are maintained. Every change is versioned with who changed it and
  when, so history is never lost.
- Each address holds: label (for example "Karama"), full line, area, site contact, phone.

### 2.6 Product Assignment & Pricing (per client)

- Assign specific products to a client at a fixed price for that client.
- Minimum Order Quantity (MOQ) is supported and optional:
  - can be set at the product level, and
  - can be set or overridden per client and product combination.
- Clients see only their assigned products at their assigned prices. Prices are locked and
  can never be edited by the client.

### 2.7 Orders (Repository)

Orders received from clients land here. This module is a record and tracking tool, not an
ERP.

- View all orders with a unique reference number per order.
- Acknowledge an order and enter Acme's internal Sales Order (SO) number.
- Acme staff can add Picklist # and Invoice # themselves.
- Updating an order's status (for example Placed, then Acknowledged, then
  Dispatched/Delivered) is reflected instantly in the Customer App, so the client can track
  their order.
- Orders table with global search, filters (client, status, date) and export.

### 2.8 Dashboard

A landing overview for Acme staff giving an at-a-glance pulse of the business:

- Key counts: orders today and this week, pending acknowledgement, active clients, total
  products.
- Recent orders list with status.
- Catalog snapshot (products per section, active vs inactive).
- Quick shortcuts to common actions (onboard client, add product, acknowledge order).

### 2.9 Themes

The admin web app ships with three themes: Light, Dark, and Semi-dark, switchable by the
user and remembered per account.

### 2.10 Global Search

A single global search bar to jump anywhere in the panel:

- Type a client name or code to open that client.
- Type an order reference, SO or invoice to open that order.
- Type a product name or code to open that product.
- Type a page name (for example "Users" or "Dashboard") to navigate to it.

Results are grouped by type (Pages, Clients, Orders, Products) for fast keyboard-driven
navigation.

---

## 3. Customer App (Android + iOS)

A clean, simple mobile app for Acme's onboarded clients, delivered on both Android and iOS.
The design follows the approved 1st prototype.

### 3.1 Sign-in

- Log in with email and password (account created by Acme).
- On first login, set your own password.
- Email OTP login supported as an alternative.
- Forgot Password link sends a reset email.

### 3.2 Browse Approved Range

- Home shows the client's approved products only, grouped by section/division and category,
  exactly as configured by Acme.
- Product cards show the square image, name, packing, unit and fixed price.
- Search within their range and filter by section or category.
- Prices are fixed and read-only.

### 3.3 Place Orders

- Add approved products to a cart, set quantities (respecting MOQ where set).
- Select a delivery address from the client's saved addresses.
- Review and place the order, which receives a unique order reference.
- Order confirmation screen (matching the prototype's "Order Placed" flow).

### 3.4 Track Orders

- Orders section lists the client's past and current orders.
- Each order shows its status (Placed, Acknowledged, Dispatched/Delivered) and, once
  entered by Acme, the reference numbers (SO, picklist, invoice) for traceability.

### 3.5 Announcements

- Acme can push special offers and communications to clients, shown in the app, so promotions
  no longer rely on email or WhatsApp.

### 3.6 Profile

- View own profile and delivery addresses (read-only; managed by Acme).
- Change password or log out.

### 3.7 AI Copilot (Assistant)

The Customer App includes a built-in AI Copilot: an assistant that answers questions and
helps clients get things done using only Acme's data and context. It works within defined
guardrails. It will not invent products or prices, will not act outside the client's own
approved range, and stays on topic to airlock. It never exposes one client's data to
another.

The Copilot helps clients:

- Answer questions about their approved range, such as "What's my price for chicken
  breast?", "Do you have anything in seafood?", or "What's the packing on this item?"
- Help place an order conversationally. The client can ask it to add items and quantities to
  the cart (for example "add 5 cartons of whole chicken to my Karama order"). The Copilot
  prepares the cart and the client reviews and confirms. It never places an order silently,
  and it always respects fixed prices and MOQ.
- Answer order-status questions, such as "Where is my last order?" or "What was my invoice
  number for order AC-8413?"

The exact conversation flow will be refined during development and beta, but the assistant
is a committed part of the build. The Copilot is part of the Customer App only and is not
included in the Admin Panel.

---

## 4. Emails & Branding

- All system emails (welcome and temporary password, first-login, password reset, OTP) are
  sent from an Acme-provided email address or domain.
- Emails are branded to Acme (logo, colours, footer).

---

## 5. Scope, Changes & Beta

We want expectations to be completely clear on both sides.

- This document is the agreed scope. If any major feature is missing or has been understood
  differently, please raise it now, before development begins, so we can plan it correctly.
- During development and the beta period we run multiple review rounds together. In those
  rounds, UI and UX polish and small-to-medium changes are expected and welcome. This is
  exactly how we make sure the product matches what Acme has in mind. Reasonable refinements
  are part of the process and are included.
- What sits outside this is large new features or a change in direction not described in
  Sections 2 to 4. Those are not refused; they are simply handled as a separate, agreed
  addition so the timeline stays transparent.

The aim is a smooth, collaborative build where the small changes are easy and the big ones
are never a surprise.

---

## 6. Explicitly Out of Scope

To keep expectations clear, the following are not part of this version:

- No online payments or payment collection of any kind.
- No client self-registration or public sign-up.
- No ERP or accounting integration (future separate development).
- No custom role builder (roles are pre-defined and ship fixed).
- No price editing by clients; prices are fixed by Acme only.
- No inventory or stock management, delivery routing, or driver tracking.
- No multi-language or multi-currency (English, AED).
- No public marketing website (this proposal covers the app and admin panel only).

Anything not listed in Sections 2 to 4 is considered out of scope for this engagement.

---

## 7. Timeline

| Stage              | Duration      | Notes                                                             |
| ------------------ | ------------- | ----------------------------------------------------------------- |
| **Development**    | **6 weeks**   | Building the Admin Panel and the Customer App with its AI Copilot |
| **Testing & Beta** | **2 weeks**   | Review rounds, bug-fixing and UI/UX refinement with Acme            |
| **Go-Live**        | After testing | Deployed and made live                                            |

**App store note:** Apple (App Store) and Google (Play Store) run their own review process
before an app goes public. These reviews are outside our control and can take anywhere from
a couple of days to a couple of weeks, so the exact public-launch date on the stores
depends partly on them.

---

## 8. After Go-Live

After go-live, the app needs a few standard cloud services to keep running: hosting and
database, logs and analytics, the email service (for OTP and password resets), and the AI
service that powers the Copilot.

- These run on accounts owned by Acme.
- Apple and Google each require a developer account to publish the app.

We will finalise the exact setup with Acme at go-live.

---

## 9. Assumptions

- Content (product images, product data, client lists, pricing) is provided by Acme; seed data
  from the current repository and prototype will be reused.
- Acme provides the sending email domain and credentials, and branding assets (logo, colours).
- Acme provides, or authorises us to create, the Apple and Google developer accounts.
- Roles and their default permissions will be finalised with Acme at kickoff.

---

## 10. Deliverables

- Customer App on Android and iOS, as per Section 3 (including the AI Copilot).
- Admin Web Panel, as per Section 2.
- Branded transactional emails, as per Section 4.
- Deployment and a short handover and walkthrough.

---

*This proposal defines the complete scope for the current version of airlock. Any feature
not described above is out of scope.*
