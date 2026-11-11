# Auditing: what is recorded, what is not, and the shape new history takes

**Date:** 11 Nov 2026 · **With:** internal (product, engineering) · **Channel:** internal

## Summary

A thorough sweep of every write the API can perform found the audit layer excellent where it
exists and absent everywhere else, and the split is not random: it follows what was promised.
[The proposal](../proposal.md) promises "a clear audit trail of **who accessed** the panel". It
never promises a record of what anyone changed. Addresses and orders got a history because the
product pages asked for one; prices, products, clients, staff accounts and permissions got
nothing because nothing asked.

What exists today, and is well built: `AddressVersion` (every add, edit and remove of a delivery
address, as a full snapshot), `OrderEvent` (placement, status, SO number, and revisions with
their before and after), `ImportRun` (every import preview, with per-row from and to), and
`SignInEvent` (every sign-in attempt, successes and failures). All four freeze the actor's name as
text beside a nullable link to the account, so deactivating or deleting a staff member never
empties the history they wrote.

What did not exist, in the order it matters: a client's approved range (adding products, every
price and MOQ change, removal, and the archive that deletes a product from every client's range
at once), staff accounts (role and permission changes, deactivation, password removal), the
catalogue (create, edit including base price, status, archive, photo), client details and status,
and exports (who downloaded which list). None recorded who, what or when beyond `updatedAt`.

Two things that were not audit gaps came out of the same sweep and were fixed first: the import
confirm, discard and rows routes checked no permission, so anyone signed in could apply or read a
run somebody else had previewed; and `SignInEvent.location` is read in two places and written in
none, so the sign-in history's "Where" column has always been empty. The first is fixed. The
second remains, and is recorded below so the wiki stops promising it.

## Decisions

### D1 · Purpose-built history per area, not a generic audit log
- **Decision:** each area that needs a history gets its own append-only table, shaped for the
  questions that area is asked. There is no single `AuditLog` table.
- **Why:** the existing four tables are the pattern, and they work because each knows its own
  shape: an address snapshot is whole, an order revision carries lines, an import run carries a
  spreadsheet. A generic log with a JSON blob answers every question badly. It also keeps a
  history table's permission the same as its area's: reading a client's price history needs
  `manageClients`, not a separate audit permission that would have to be invented and granted.
- **Status:** ✅ Agreed

### D2 · New history tables are events with before and after, not snapshots
- **Decision:** a new history table records one event per change: who, when, a kind, and a
  `detail` listing each changed field as `{field, from, to}`. Addresses keep their snapshot shape;
  nothing already built changes shape.
- **Why:** a price is one number people compare with the one before it. "What was it, and who
  changed it" is answered by the row itself, rather than by finding the previous row and
  subtracting. `{field, from, to}` is also the shape every import preview already lists its
  changes in, so a reader meets one diff vocabulary. Snapshots stay right for addresses, where an
  order points at one exact version and has to read it whole.
- **Status:** ✅ Agreed

### D3 · The approved range is first; the other areas are open
- **Decision:** the first purpose-built table is `ApprovedProductEvent`: a product added to a
  client's range, priced, removed, or taken out because it was archived, each with the before
  and after of price, MOQ, packing and unit, and each with the import run it came from when it
  came from one. The product's code and name are frozen onto the entry, because the range row
  itself is hard-deleted on removal and there is nothing else for the history to hang off.
- **Why first:** it is money, and it was the largest gap. "Who changed this client's price, and
  what was it before" was unanswerable.
- **Open, in this order, each to follow the same shape:** staff accounts, roles and permissions;
  the catalogue; client details and status; exports. Recorded here so nobody rediscovers the gap.
- **Status:** ✅ Agreed for the range · ❓ the rest are scoped, not scheduled

### D4 · Every staff action is tied to its sign-in and device
- **Decision:** every history row a staff member writes records the session it was written under,
  the device it was made from ("Chrome on macOS") and the address. This applies to the three
  existing tables as well as to new ones. The acting staff context carries all three, so a write
  cannot be made without them.
- **Why:** sign-in history and change history were two unjoinable lists keyed only by staff id.
  A disputed price change could be tied to a person but not to a sign-in, a device or a place.
- **What it required:** the admin panel calls the API from its own server, so until now every
  staff request reached the API looking like the Next container: one device and one address for
  the whole company, which is also what sign-in history had been recording. The admin now
  forwards the person's own browser agent and address on every request. The API already read the
  first `x-forwarded-for` entry, so nothing changed on that side.
- **Status:** ✅ Agreed

### D5 · Reading a history needs the area's read permission, not an audit permission
- **Decision:** the range history is readable by anyone who may open the client (`manageClients`),
  the same as the address history. Changing a price needs `managePricing`; seeing who changed it
  does not.
- **Status:** ✅ Agreed

## Known gaps left as they are

- **Sign-in "Where" is always empty.** `location` is never written. Decided not to add a
  third-party lookup for it. The wiki pages that promise "approximate location" should stop.
- **Nothing is ever pruned.** Sessions, sign-in events and import previews (which hold the whole
  parsed spreadsheet) grow without limit. A retention rule is a separate decision.
- **Who confirmed or discarded an import** is still not recorded on the run; only who previewed it
  is. Belongs with the exports area in D3.
- **The client is never recorded as having seen a change.** Already documented in
  [the order revision decision](2026-11-08-order-revision.md), D7, and unchanged.

## Wiki to update

- `proposal.md` §"User activity tracking": the audit trail now covers changes as well as access.
- `product/04-admin-panel.md` and `product/02-core-concepts.md`: the sign-in history columns
  promise "approximate location", which is not delivered and not planned.
- `product/04-admin-panel.md` §Clients › Approved products: add the range history.
