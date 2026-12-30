# How the food pack's data is generated

**Date:** 30 Dec 2026

## Summary

The seed data is back, written by a generator in the food pack. Building it settled four
things that [the 29 Dec entry](2026-12-29-air-gapped-procurement.md) left open or got
slightly wrong.

## Decisions

### D1 · The product snapshot drops branded rows; brands are invented, not swapped in
- **Before:** 29 Dec D4 said products come from an open dataset "with every brand replaced
  by an invented one".
- **Decision:** the snapshot keeps only generic produce. USDA's SR Legacy set names real
  brands inside about a thousand of its descriptions, so those rows are dropped, along
  with cooked and prepared foods, leaving 1,577 commodity lines. The generator then
  assigns invented brands to them.
- **Why:** a brand inside free text cannot be replaced reliably, and a missed one would be
  a real company in the repository. Dropping the row cannot miss.
- **Limit:** the filter is a set of patterns, not a proof. The snapshot is small enough to
  read and is read again whenever it is rebuilt.
- **Status:** Done. Refines 29 Dec D4; the rule that no real company appears is unchanged.

### D2 · The snapshot is checked in, and the generator never uses the network
- **Decision:** the curated file lives in `codebase/packs/food/source/` with the script
  that built it and a note of where it came from. The generator reads that file and
  nothing else.
- **Why:** it makes generation repeatable and lets it run with no connection, which is the
  project's own claim.
- **Status:** Done

### D3 · Anchors plus bulk
- **Decision:** a pack's data has two parts. **Anchors** are a few hand-written records
  the test suites name outright: two clients, some product codes, six orders. **Bulk** is
  everything else, generated from the snapshot with one seeded random stream per section.
- **Why:** tests need records they can name, and a catalogue needs realistic volume. One
  stream per section means adding a client does not reshuffle the catalogue.
- **Cost accepted:** the anchors are coupled to the tests. Changing one means changing
  both.
- **Status:** Done

### D4 · Invented contact details cannot reach anyone
- **Decision:** generated phone numbers use the country code +999, which is unassigned, so
  nothing dialled with it connects. Outlet and client names are invented. Only cities and
  districts are real.
- **Why:** a plausible local number might be somebody's.
- **Not yet done:** older examples elsewhere in the code and these pages still use
  plausible local numbers.
- **Status:** Agreed, done for generated data

### D5 · Local services use their own host ports
- **Decision:** Postgres is on host port 5434 and Mailpit on 1026 and 8026, each one off
  its default.
- **Why:** another project on the same machine used the previous Postgres port, and a
  database command could have reached the wrong server. Separate ports make that
  impossible, and let both run together.
- **Status:** Done

## Not decided

- The mobile app's demo data, which has a different shape from the seed.
- Whether product photos are generated placeholders for good, or until real ones exist.
