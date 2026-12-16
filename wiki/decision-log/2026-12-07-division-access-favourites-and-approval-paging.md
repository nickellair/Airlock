# Division access for staff, favourites in the app, and paging in the approval picker

**Date:** 7 Dec 2026

## Summary

Three changes. Staff can be limited to particular product divisions (D1 to D3). Clients can
favourite products in the app and find them in a new tab (D4). The picker for approving
products to a client pages through every match instead of stopping at 50 (D5).

## Decisions

### D1 · Division access is set per person, and everyone starts with every division
- **Before:** three fixed roles and six switches, with no notion of division.
- **Need:** an Administrator decides whether a person can work on a division such as Acme
  Gourmet.
- **Decision:** each staff member's page in **Users** gains a **Divisions** section: an
  **All divisions, including new ones** switch, and, when that is off, one switch per
  division. New accounts start with All divisions on, and so did every existing account. A
  division added later is open to everyone on All divisions and closed to everyone
  restricted to a list. A restricted account must keep at least one division.
- **Status:** ✅ Agreed

### D2 · Division access limits the catalogue only
- **Decision:** a closed division's products are hidden from that person everywhere the
  catalogue appears: Products, search, the dashboard's catalogue figures, catalogue and
  approved-range exports, and photo uploads. They cannot create, edit, archive or reprice
  those products, nor add them to, reprice them in or remove them from a client's range.
  Import rows for them are held back as needing attention, with the reason given.
  **Clients and orders are not affected**: a restricted person still sees every client and
  every order, including the lines of a closed division, because an order is worked as a
  whole.
- **Status:** ✅ Agreed

### D3 · Administrators always have every division
- **Decision:** an Administrator cannot be restricted. Saving an Administrator stores All
  divisions whatever the form sent, so nothing lies dormant if the role is later changed.
- **Why:** there is always one account that can see and fix the whole catalogue.
- **Status:** ✅ Agreed

### D4 · Clients can favourite products and find them in a Favourites tab
- **Before:** the customer app had Shop, Cart, Orders and Account tabs.
- **Decision:** a heart on each product marks it as a favourite. A fifth tab,
  **Favourites**, lists them and lets the client add them to the cart from there. Favourites
  are saved on the server against the **client account**, so everyone who signs in as that
  client, on any phone, shares one list. A product that leaves the client's approved range,
  or is archived, drops out of the list without being forgotten, and returns if it comes
  back.
- **Status:** ✅ Agreed

### D5 · The approval picker pages through every match
- **Before:** the Add products dialog stopped at 50 items.
- **Decision:** the dialog shows 50 at a time with **Previous** and **Next**, and says which
  range of how many it is showing. Ticks already made are kept while paging.
- **Status:** ✅ Agreed
