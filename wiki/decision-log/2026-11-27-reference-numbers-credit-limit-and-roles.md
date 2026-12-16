# Shipment and invoice numbers, a client credit limit, a Next step column, Copy order details, and role descriptions

**Date:** 27 Nov 2026, settled 29 Nov 2026

## Summary

Seven requests were weighed together. Six were settled here and one, several units of
measure per item, is parked (D9). Two of the six reversed earlier decisions: **invoice
numbers came back** as an internal reference (D2 partly superseded 9 Sep D6), and **clients
see the SO number only** (D4 closed 9 Sep D8).

Much of this has since moved again. The shipment number went on 10 Dec 2026 and the invoice
number on 14 Dec 2026. Each decision below says what still holds.

## Decisions

### D1 · A shipment number is required to mark an order Dispatched
- **Before:** after 9 Sep D6, moving an order to Dispatched asked for nothing.
- **Need:** a shipment number recorded on the order before it is dispatched.
- **Decision:** **Mark as dispatched** asks for a **Shipment number**. It appears in the
  order panel's Reference numbers section under the SO number, is searchable in the admin
  panel, and is in the orders exports.
- **Status:** ❌ Superseded by 10 Dec 2026 D2
  ([three order statuses](2026-12-10-three-order-statuses.md)): the shipment number is removed,
  together with the Dispatched status.

### D2 · An invoice number is required to mark an order Delivered
- **Before:** 9 Sep D6 ([initial scope](2026-09-09-initial-scope.md)) removed invoice numbers
  entirely: no fields, columns, imports or display.
- **Need:** an invoice number recorded on the order before it is marked delivered.
- **Decision:** **Mark as delivered** asks for an **Invoice number**. This supersedes 9 Sep D6
  **for invoice numbers only**; picklist numbers stay out. The invoice number is an internal
  reference: it is never shown to clients (see D4), and the Acme Assistant never states it.
- **Status:** ❌ Superseded by 14 Dec 2026 D1
  ([invoice number removed](2026-12-14-invoice-number-removed.md)): Mark as delivered asks for
  nothing.

### D3 · Shipment and invoice numbers are numeric, unique, and correctable
- **Decision:** both are digits only. Each is unique across orders, as the SO number is.
  Staff with Update Order Status can correct any of the three reference numbers from the
  order panel at any status, and each correction is a line in the order's history.
- **Status:** ✅ Agreed, and now applies to the SO number only. The shipment number went on
  10 Dec 2026 and the invoice number on 14 Dec 2026.

### D4 · Clients see the SO number and nothing else
- **Before:** 9 Sep D8 removed internal reference numbers from the app and left the detail
  open.
- **Decision:** the customer app shows the order reference and, once acknowledged, the SO
  number. Shipment and invoice numbers are not sent to the app at all. This closes 9 Sep D8.
- **Status:** ✅ Agreed

### D5 · The order book gets a Next step column
- **Need:** marking an order delivered straight from the orders table.
- **Decision:** the orders table gains a **Next step** column. Each row shows the one action
  its status allows and pressing it opens a compact dialog for that step, asking for the
  number the step needs. Delivered rows show nothing. Orders still move one step at a time:
  there is no jump from Acknowledged to Delivered.
- **Status:** ✅ Agreed. With three statuses (10 Dec 2026 D5) the column offers Acknowledge
  order and Mark as delivered, and since 14 Dec 2026 D2 Mark as delivered is one click with
  no dialog.

### D6 · Copy order details from the order panel
- **Need:** copying an order's lines into an ERP sales order without retyping, in the six
  columns an ERP sales line takes: Type, Item No., Item Description, Unit of Measure,
  Quantity, Unit Price.
- **Decision:** the order panel's Items section has a **Copy order details** button that
  opens a dialog showing those six columns and copies them tab-separated. **Type** is always
  `item`. **Unit of Measure** is the unit the line was ordered in, written as short ERP codes
  (CTN, PCS, KG). **Unit Price** is the frozen line price in AED.
- **Status:** ✅ Agreed. The unit-code mapping is the platform's own guess, kept in
  `packages/contracts/src/erp.ts` beside the 9 Sep D2 export layout, and both are
  placeholders until a real ERP is named.

### D7 · Each client has a credit limit
- **Need:** a credit limit per client, set from the admin panel and shown in the client's
  Account tab with the line "Over-limit and past-due accounts won't be processed". A simple
  number, Administrator only, which the assistant can mention if asked.
- **Decision:**
  - A client record carries an optional **credit limit** in AED. Only an **Administrator**
    can set, change or clear it, from the client's Details tab. Sales and Operations see it
    read-only.
  - The customer app's Account tab shows it, with the disclaimer above, beside the payment
    terms and account manager.
  - The Acme Assistant shows it on the account card when asked.
  - It is **information, not a rule**. airlock has no balance, invoice or payment data, so
    nothing in the app blocks an order against it. Staff hold such orders themselves.
- **Status:** ✅ Agreed
- **Open:** a change to the limit is not recorded, because client details are not audited
  yet ([the audit layer entry](2026-11-11-audit-layer.md), D3).

### D8 · Roles carry a description
- **Need:** Sales and Operations looked the same in the admin panel, with nothing saying how
  they differ.
- **Decision:** each role has a one-line description shown wherever a role is chosen or
  displayed. The role's defaults are unchanged. In code the role only sets the starting
  permission switches and gates the Administrator-only actions (addresses, password resets
  and credit limits), so a description describes the starting point, not what a particular
  person can do after their switches are changed.
  - Administrator: everything, including staff accounts, delivery addresses and client
    credit limits.
  - Sales: looks after clients, their details, approved products and prices; can also work
    orders.
  - Operations: works orders from Placed to Delivered, and nothing else unless a switch is
    turned on.
- **Status:** ✅ Agreed

### D9 · Several units of measure per item
- **Need:** some items are sold in more than one unit (an item in CTN and in PCS) at
  different prices.
- **Decision:** parked. Today a product has one unit and one price per client. Price sheets
  also use "UOM" to mean the packing ("1X20KG") while this request uses "Unit of Measure" to
  mean CTN or PCS, so the two terms collide.
- **Status:** ❓ Needs a design. Before any build: does one client ever buy the same item in
  two units, is the second price set independently, and does the MOQ differ per unit?
