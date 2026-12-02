# Shipment and invoice numbers, a client credit limit, a Next step column, Copy order details, and role descriptions

**Date:** 27 Nov 2026 (Acme's requests) and 29 Nov 2026 (Acme's answers) · **With:** Acme Foods ·
**Channel:** not recorded

## Summary

Acme sent seven requests. Six are settled here. One, multiple units of measure per item, is
parked (D9). Two of the six reverse earlier decisions, and this entry says so plainly so
that the older entries stop being quoted against them: **invoice numbers come back** as an
Acme-internal reference (D2 partly supersedes D6 of 9 Sep 2026), and **clients see the SO
number only** (D4 closes D8 of 9 Sep 2026).

## Decisions

### D1 · A shipment number is required to mark an order Dispatched

- **Proposal:** §2.7: moving to Dispatched asked for a picklist and invoice number; the
  9 Sep entry removed both, so the step asked for nothing.
- **Acme said:** before dispatching, a shipment number must be added to the order's
  reference numbers, under the SO number.
- **Decision:** **Mark as dispatched** asks for a **Shipment number**. It appears in the
  order panel's Reference numbers section under the SO number, is searchable in the admin
  panel, and is in the orders exports.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/02-core-concepts.md` (order journey, reference numbers),
  `product/04-admin-panel.md` (Orders), the in-app help page `order-management.mdx`

### D2 · An invoice number is required to mark an order Delivered

- **Proposal:** §2.7 had an Invoice # typed at dispatch. D6 of
  [the 9 Sep entry](2026-09-09-acme-remarks-on-proposal.md) removed invoice numbers
  "entirely: no fields, columns, imports or display".
- **Acme said:** before marking an order delivered, an invoice number must be added to the
  reference numbers.
- **Decision:** **Mark as delivered** asks for an **Invoice number**. This supersedes D6 of
  9 Sep **for invoice numbers only**. Picklist numbers stay out of the product. The invoice
  number is an Acme-internal reference: it is never shown to clients (see D4), and the Acme
  Assistant never states it.
- **Status:** ✅ Agreed
- **Wiki to update:** as D1, plus `product/05-ai-assistant.md`

### D3 · Shipment and invoice numbers are numeric, unique, and correctable

- **Acme said:** numeric; unique; can be corrected later.
- **Decision:** both are digits only. Each is unique across orders, as the SO number is.
  Staff with Update Order Status can correct any of the three reference numbers from the
  order panel at any status, and each correction is a line in the order's history.
- **Status:** ✅ Agreed

### D4 · Clients see the SO number and nothing else

- **Proposal:** §3.4 showed SO, picklist and invoice numbers in the app. D8 of 9 Sep
  removed them and was left as "needs clarification".
- **Acme said:** clients do not see shipment or invoice numbers.
- **Decision:** the customer app shows the order reference and, once acknowledged, the SO
  number, as it does today. Shipment and invoice numbers are not sent to the app at all.
  This closes D8 of 9 Sep.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/03-customer-app.md` (Orders)

### D5 · The order book gets a Next step column

- **Acme said:** asked for a **Mark as delivered** column in the orders table.
- **Decision:** the orders table gains a **Next step** column. Each row shows the one
  action its status allows (Acknowledge order, Mark as dispatched, Mark as delivered) and
  pressing it opens a compact dialog for that step, asking for the number the step needs.
  Delivered rows show nothing. Orders still move one step at a time: there is no jump from
  Acknowledged to Delivered, because Acme's own D1 and D2 make every step ask for a number.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/04-admin-panel.md` (Orders table)

### D6 · Copy order details from the order panel

- **Acme said:** asked for a way to copy an order's details, from a button beside the items
  list, in the shape Acme's ERP takes a sales line: Type, Item No., Item Description, Unit of
  Measure, Quantity, Unit Price.
- **Decision:** the order panel's Items section has a **Copy order details** button that opens a
  dialog showing those six columns and copies them tab-separated. **Type** is always
  `item`. **Unit of Measure** is the unit the line was ordered in, written as Acme's ERP
  codes (CTN, PCS, KG). **Unit Price** is the frozen line price in AED.
- **Status:** ✅ Agreed. The unit-code mapping is ours; confirm the full code list with
  ERP Lead alongside the D2 export layout.

### D7 · Each client has a credit limit

- **Acme said:** each customer gets a credit limit set from the admin panel and shown in the
  client's Account tab, with the line "Over-limit and past-due accounts won't be
  processed". Administrator only. A simple number. The assistant mentions it if asked.
- **Decision:**
  - A client record carries an optional **credit limit** in AED. Only an **Administrator**
    can set, change or clear it, from the client's Details tab. Sales and Operations see it
    read-only.
  - The customer app's Account tab shows it, with the disclaimer above, beside the payment
    terms and account manager.
  - The Acme Assistant shows it on the account card when asked.
  - It is **information, not a rule**. airlock has no balance, invoice or payment data,
    so nothing in the app blocks an order against it. Acme holds such orders itself.
- **Status:** ✅ Agreed. Amounts and terms never go in this log (see the README).
- **Open:** a change to the limit is not recorded, because client details are not audited
  yet ([the audit layer entry](2026-11-11-audit-layer.md), D3). Accepted for now.
- **Wiki to update:** `product/02-core-concepts.md` (clients), `product/03-customer-app.md`
  (Account), `product/04-admin-panel.md` (client Details tab)

### D8 · Roles carry a description

- **Acme said:** Sales and Operations look the same in the admin panel; what is the
  difference?
- **Decision:** each role has a one-line description shown wherever a role is chosen or
  displayed. We wrote them; the role's defaults are unchanged. In code the role only sets
  the starting permission switches and gates two Administrator-only actions (addresses,
  password resets, and now credit limits), so a description describes the starting point,
  not what a particular person can do after their switches are changed.
  - Administrator: everything, including staff accounts, delivery addresses and client
    credit limits.
  - Sales: looks after clients, their details, approved products and prices; can also work
    orders.
  - Operations: works orders from Placed to Delivered, and nothing else unless a switch is
    turned on.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/02-core-concepts.md` (roles table; done in this change)

### D9 · Multiple units of measure per item

- **Acme said:** some items are sold in more than one unit (an item in CTN and in PCS) at
  different prices.
- **Decision:** parked. Today a product has one unit and one price per client, and Acme's
  older price sheets use "UOM" to mean the packing ("1X20KG") while the new request uses
  "Unit of Measure" to mean CTN or PCS. Before any build Acme must say whether one client
  ever buys the same item in two units, whether the second price is set independently, and
  whether the MOQ differs per unit.
- **Status:** ❓ Needs clarification

## Open questions

- D6: Acme's full list of ERP unit codes, with the D2 export layout, from ERP Lead.
- D7: whether a credit-limit change should be recorded once client details are audited.
- D9: the three questions above.

## Next steps

- [ ] Build D1 to D8.
- [ ] Update the product pages listed above, then mark each decision 📝 Wiki updated.
