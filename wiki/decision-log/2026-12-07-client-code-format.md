# Client codes are Acme's own customer numbers

**Date:** 7 Dec 2026 · **With:** Acme Foods, relayed by the project lead · **Channel:** screenshot of Acme's customer list

## Summary

Acme showed how its customer numbers look: GLC-1-0001, GLC-A-0003 and so on. The app now
stores and shows those numbers exactly, and accepts only numbers in that format (D1 to D3).

## Decisions

### D1 · The client code is Acme's customer number, unchanged

- **Proposal:** §2.1 clients: each client has a code, given as C-CPK-001.
- **Acme said:** a screenshot of its customer list, numbered GLC-1-0001, GLC-1-0002,
  GLC-A-0001 and so on.
- **Decision:** the app no longer adds "C-" in front of Acme's number. A client sees
  GLC-1-0001 in the app, staff see and search the same, and imports match on it. Clients
  already stored with the prefix lose it in a database migration; nothing else about them
  changes.
- **Status:** ✅ Agreed · 📝 Wiki updated
- **Wiki to update:** `product/02-core-concepts.md` (client details)

### D2 · Only numbers in Acme's format are accepted

- **Proposal:** none.
- **Acme said:** the format above.
- **Decision:** a client code is three capital letters, a dash, one letter or digit (the
  first character of the client's name), a dash and four digits. The rule applies when
  staff create or edit a client and when a Clients import is checked. 2,127 of the 2,133
  customers in Acme's October export already follow it. The other four are left out of the
  data: C180 and C276 are counter cash-sale accounts, which nobody orders through the app
  as, and GBD-X101 and GBD-X102 need current numbers from Acme. A client stored before the
  rule keeps working, and is asked for a valid code the next time its details are saved.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/02-core-concepts.md`

### D3 · The two pilot clients get test codes

- **Proposal:** none.
- **Acme said:** nothing; the project lead chose this.
- **Decision:** Copper Pot Kitchen becomes TST-B-0001 and Saltwater Fish Bar TST-B-0002, so
  they cannot be mistaken for one of Acme's numbers. Copper Pot Kitchen is also in Acme's export
  as GLC-B-0001 (COPPER POT KITCHEN L.L.C); the two stay separate for now.
- **Status:** ✅ Agreed
- **Wiki to update:** none

## Open questions

- ~~What are the current numbers for LEGACY CUSTOMER ONE (GBD-X101) and LEGACY CUSTOMER
  TWO (GBD-X102)?~~ Closed 11 Dec 2026: no GBD customers come to the app
  ([10 Dec entry](2026-12-10-sales-order-number-format.md), D5).
- Should the pilot Copper Pot Kitchen become Acme's GLC-B-0001 record?

## Next steps

- Ask Acme the two questions above.
