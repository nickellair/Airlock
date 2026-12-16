# Client codes are the distributor's own customer numbers

**Date:** 7 Dec 2026

## Summary

A client code is the distributor's own customer number, such as GLC-1-0001 or GLC-A-0003.
The app stores and shows those numbers exactly, and accepts only numbers in that format
(D1 to D3).

## Decisions

### D1 · The client code is the customer number, unchanged
- **Before:** each client had a code with an added prefix, such as C-CPK-001.
- **Decision:** the app no longer adds "C-" in front of the customer number. A client sees
  GLC-1-0001 in the app, staff see and search the same, and imports match on it. Clients
  already stored with the prefix lose it in a database migration; nothing else about them
  changes.
- **Status:** ✅ Agreed

### D2 · Only numbers in the format are accepted
- **Decision:** a client code is three capital letters, a dash, one letter or digit (the
  first character of the client's name), a dash and four digits. The rule applies when staff
  create or edit a client and when a Clients import is checked. A few legacy codes in the
  source data did not fit, such as counter cash-sale accounts that nobody orders through the
  app as; the migration leaves those as they were. A client stored before the rule keeps
  working, and is asked for a valid code the next time its details are saved.
- **Why:** checking where a code is typed or imported, not where it is read, means the rule
  can tighten without breaking any record already stored.
- **Status:** ✅ Agreed

### D3 · The two test clients get test codes
- **Decision:** the two test clients the e2e suite signs in as, Copper Pot Kitchen and
  Saltwater Fish Bar, become TST-B-0001 and TST-B-0002, so they can never be mistaken for a
  real customer number.
- **Status:** ✅ Agreed
