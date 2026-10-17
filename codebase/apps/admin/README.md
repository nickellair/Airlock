# airlock — Admin panel

The web panel Acme staff use to manage clients, the catalogue and the order book.

The product is described in [`wiki/product/04-admin-panel.md`](../../../wiki/product/04-admin-panel.md);
how the monorepo is put together is in [`wiki/engineering`](../../../wiki/engineering/readme.md).
This file covers only what is specific to this app.

## Running it

```bash
cd codebase
cp .env.example .env
pnpm bootstrap     # install, start Postgres + Mailpit, migrate, build
pnpm dev           # admin on http://localhost:3000
```

If something else already owns port 3000, set `PORT_ADMIN=3002` in `.env`.
Postgres is on **5433**, not 5432 — the engineering wiki explains why.

| Command | What it does |
| ------- | ------------ |
| `pnpm --filter admin dev` | Just this app |
| `pnpm --filter admin test` | Vitest |
| `pnpm --filter admin fixtures` | Regenerate sample data from Acme's spreadsheet |
| `pnpm --filter admin check:tokens` | Fail if a raw hex value crept into a component |

Visit [`/ui`](http://localhost:3000/ui) for a page showing every design-system
primitive in every variant. It is a development reference, not a product screen.

## There is no backend yet

This app renders **sample data**, not a database. Everything flows through one
module — [`src/lib/data`](src/lib/data) — whose functions have the signatures a
real API client will have: async, one serializable argument, returning
`@app/contracts` types.

```
src/lib/data/
  orders.ts  clients.ts  products.ts  staff.ts    reads
  *.mutations.ts                                  writes
  queries.ts                                      URL params -> typed filters
  view-models.ts                                  shapes the screens render
  mock/db.ts                                      the stand-in store
  mock/fixtures/*.json                            generated sample data
```

**To move to the real API,** replace the bodies in `orders.ts`, `clients.ts`,
`products.ts` and `staff.ts` with `fetch` calls, point the `*.mutations.ts`
files at the API, and delete `mock/`. Nothing in `src/app` or `src/components`
should need to change — that is the whole point of the arrangement, and the
rule that keeps it true is: **only `lib/data` may import from `mock/` or
`fixtures/`.**

Two things to know about the mock store:

- **It is process-local and resets.** Edits are lost when the dev server
  restarts or hot-reloads, and are not shared between server instances. A demo
  deployment must therefore run a single instance.
- **Reads return copies.** `getClient` and friends `structuredClone` their
  result, so a caller cannot accidentally mutate application state — and the
  mock behaves like a network boundary, which is what it is standing in for.

### The sample data

Generated from Acme's own price sheet (`scripts/data/CUSTOMER SAMPLE.xlsx`)
by `scripts/build-fixtures.mjs`: **223 products, 2 clients, 8 branches, 254
approved lines**. Real product names and real agreed prices, which is what
exposes layout problems that ten tidy rows never would.

```bash
pnpm --filter admin fixtures    # regenerate, then copy referenced images
```

- **Order dates are anchored to the day you generate them**, so the dashboard's
  "orders today" and the date filters have something to show. Regenerating on a
  different day therefore rewrites every date — expect a wide diff. Within one
  day the output is byte-identical, and `ACME_FIXTURE_DATE=2026-06-16` pins it.
- **The orders and their history are invented.** The spreadsheet has no order
  data. Products, clients, branches and prices are Acme's.
- **Only referenced images are copied** (23 files, ~6MB). The prototype's media
  folder is 66MB; `scripts/copy-media.mjs` takes just what the fixtures point at.

## How the screens are built

**State lives in the URL.** Filters, search text, page number, which panel is
open, which tab is active — all search params or route segments. That is why the
tables and panels are server components with no client state, why every view is
shareable, and why the dashboard can link straight to "orders waiting for
acknowledgement".

**`"use client"` appears only on leaf components** under `components/` or a
route's `_components/`, never on a `page.tsx` or `layout.tsx`. Today that is the
filters, the forms, the overlay shells, the sidebar and the command palette —
about five small files. Everything else renders on the server.

**Durable sub-navigation is a route; transient overlays are a search param.**
A client's four tabs are four routes. An order panel is `?order=AC-841205`.

**Tables paginate at 50 rows, filtered server-side.** No virtualization: it
would force the tables client-side and break both Cmd+F and table semantics,
and a few hundred rows does not need it. If Acme's catalogue grows to tens of
thousands, the server-side filtering is already the right foundation.

### Next.js 16 constraints worth knowing

`cacheComponents` is enabled, which has bitten this app three times:

1. **`new Date()` throws at build time** in anything that could be prerendered.
   Call `await connection()` first — see `_components/greeting.tsx`.
2. **`usePathname()` must be inside `<Suspense>`.** It is request-time URL data,
   so the sidebar, top bar and tab bars are each wrapped.
3. **Routes stay mounted and hidden** rather than unmounting, so an overlay held
   in `useState` reappears on Back. Another reason overlays live in the URL.

Most routes build as **◐ Partial Prerender**: the shell is static HTML and the
data streams in.

### Design tokens

Colours, fonts, radii and shadows are defined once in
[`src/app/globals.css`](src/app/globals.css) in three tiers — raw palette,
semantic per-theme values, then `@theme inline` to expose them to Tailwind.
**`@theme inline` is load-bearing**: plain `@theme` bakes values into utilities
and theme switching silently stops working.

That file is the only place a hex literal belongs. An ESLint rule and
`pnpm check:tokens` both fail on hexes and on off-scale radii like
`rounded-2xl`, because in the prototype roughly 15 raw hex values leaked into
components despite a tokens-only rule.

**Only the Light theme is built.** Semi-dark and Dark are specified, and the
token layer is structured for them: add a `[data-theme="..."]` block in
`globals.css` and read the cookie in `src/lib/theme.ts`. That function is the
entire change surface. Note that reading a cookie in the root layout opts every
route out of prerendering — a deliberate trade when the time comes.

## Product decisions encoded here

Settled decisions are applied directly in the code:

- **D6 — picklist and invoice numbers are gone.** No fields, columns, display or
  search. The spec's §3 still describes them and even says the dispatch step
  asks for them; the decision log is newer and wins. `lib/domain/order-status.ts`
  and the order book both carry comments saying so. **Please do not "fix" them
  back.** A test asserts no fixture contains either word.
- **D3 — only an Administrator may change a delivery address.** Enforced in the
  Server Action, not just hidden in the UI.

Unresolved decisions are isolated so flipping one is a located edit:

| Decision | Where it lives | To flip |
| -------- | -------------- | ------- |
| D1 · drop the Acme Pantry division | `lib/config/decisions.ts` | Change the list; divisions are read from data elsewhere |
| D5 · SO number system-generated | `lib/config/decisions.ts` | `SO_NUMBER_IS_STAFF_ENTERED` |
| D7 · two statuses, not four | `lib/domain/order-status.ts` | Delete the two middle entries from `ORDER_STATUS_FLOW` |

The order status flow is also the one business rule this app enforces: the
server recomputes the next status rather than accepting one from the form, so a
stale page cannot skip Acknowledged. The prototype allowed any status at any
time and said so on screen.

**One correction to the prototype:** it displayed order statuses as "Requested"
and "Confirmed" and had no Dispatched state at all. The spec requires the four
names — Placed, Acknowledged, Dispatched, Delivered — everywhere, so the labels
come from the domain module. Worth mentioning to Acme, since it is a visible
difference from the approved design.

Money is **integer fils** everywhere. It becomes a decimal in exactly two
places: parsing what someone typed (`parseAedToFils`) and formatting for display
(`formatAed`). VAT is computed once on the subtotal, never per line, by
`orderTotals()` in `@app/contracts` so all three apps agree.

## Import & export

Spec §9, "one flow, used everywhere", in `components/domain/transfer/`.

The window is the same component wherever it opens — Products, Clients, the
two per-client tabs, and the order book — parameterised by kind from the
`TRANSFER` table in `lib/data/transfer.ts`. It opens on a URL
(`?import=products`), like every other overlay here, so it survives a refresh
and the contents render on the server.

Three things worth knowing before changing it:

- **Nothing is written until Confirm.** Upload and preview store the preview,
  not the data, so re-uploading a corrected file is the ordinary way to use
  the window rather than a recovery path. Confirm applies the stored rows, so
  what was on screen is what gets saved.
- **The window holds one state, not several booleans.** `ImportState` in
  `lib/transfer-state.ts` is `choose | preview | done`, and both the upload
  and the confirm go through the same `useActionState`. A second hook would
  hold a second copy of the step and the two would disagree.
- **Opened from a client's page, the import is confined to that client.** The
  spec gives this two doors and they are not the same promise: from Saltwater Fish Bar's
  page, a row for Copper Pot Kitchen is a mistake, so it is skipped with a reason
  saying where to take it. The API enforces that (`?client=CODE`), not the UI.

Downloads go through route handlers under `app/downloads/`, not a
`next.config` rewrite, so there is somewhere to attach a session when auth
lands and somewhere to turn "not signed in" into a redirect rather than a
downloaded error page.

**Not covered yet, both waiting on authentication:**

- The clients import's **"Send welcome emails now"** tick-box (§9), which has
  nothing to send until there is an invitation email.
- The spec's **progress bar** for thousands of rows. The upload is a single
  request and the parse is not observable from the browser, so the window
  shows a pending state rather than a bar that would have to be invented.
  A real one needs the import to report progress, which is a server change.

## Authentication

Email plus a 6-digit code, with a password as an optional extra (spec §1).
Every rule — single use, the ten-minute expiry, the five-attempt lockout,
and answering an unknown address exactly like a known one — lives in the
API, because the mobile app signs in through the same endpoints and has to
get the same answers.

**The token lives in a cookie here and travels as a bearer.** The API never
sets a cookie: it serves two origins, this Next server and a React Native
app, and a cookie reaches neither reliably. So this app keeps the token in an
HttpOnly cookie on its own origin (`lib/auth/token.ts`) and attaches
`Authorization: Bearer` in one place (`lib/api/client.ts`). The browser never
sees the token, and the API has no cookie-authenticated surface, so it has no
CSRF surface either.

**Two layers guard a route, and both are needed.**

- `middleware.ts` turns away requests with no session cookie. It is here
  rather than in a layout because under `cacheComponents` a `cookies()` call
  during render opts the route out of prerendering — it would cost every
  console route its prerendered shell at once.
- `requireSession()` asks the API whether the session is actually live, inside
  the Suspense boundary that was already doing request-time work.

The middleware stops the signed-out; the page stops the stale. Neither is
sufficient: the middleware cannot tell a live token from a dead one without a
round trip per navigation, and the page cannot run before the shell is sent.

**`/signed-out` exists to break a loop.** A cookie that is present but
expired looks signed-in to the middleware, which bounces it away from
`/sign-in`; the panel then finds the session dead and sends it back. Round and
round, with no way to sign in again. `requireSession()` therefore redirects to
`/signed-out`, a Route Handler that deletes the cookie first — the one thing
neither the middleware nor a render can do. `src/middleware.test.ts` pins it.

**The theme is applied by a script, not by reading a cookie.** Light,
Semi-dark and Dark all exist in the token layer; a component never asks which
theme it is in. The choice is stored on the staff row so it follows a person
to another machine, and cached in a (readable, non-HttpOnly) cookie that a
small blocking script in `<head>` applies before first paint. That keeps every
route prerenderable and avoids a flash of the wrong theme. The worst a hostile
script could do with that cookie is change somebody's colours.

## Not built yet

Present in the spec, absent here — mostly because the prototype has no design
for them, so there was nothing to port:

- **Announcements** (§6).
- The **date-range filter** on the order book.
- **MOV** (decision D4).

## Testing

```bash
pnpm --filter admin test
```

77 tests, covering the things worth covering: the status flow, money formatting
and parsing, URL-query parsing, the staff and client business rules, search, and
**fixture integrity** — that every approved line and order line resolves to a
real product, every order address belongs to its client, all money is integer,
and every referenced image exists on disk.

Deliberately not tested: snapshots of screen markup, and the mock data layer
itself, which is throwaway.

**Known gaps in verification, stated plainly:**

- **No accessibility audit has been run.** The components were built with
  keyboard and screen-reader behaviour in mind — native `<dialog>` for overlays
  so focus trapping and Escape come from the browser, real `<table>` semantics,
  labelled fields, `aria-current` on navigation, combobox roles on the palette —
  but none of that has been checked with axe or a screen reader. The known
  weak point is the command palette, which is the one widget with hand-rolled
  ARIA.
- **Server Action submissions were verified by unit test, not by clicking.**
  The mutation logic is well covered; the wiring between a form submit and its
  action has not been exercised in a browser.
- **The sign-in flow was verified end to end with a real session, by hand.**
  Requesting a code, reading it out of the API log, exchanging it for a token,
  carrying that token in the cookie, reaching every console route and a
  protected download, and the stale-cookie loop. What is *not* covered is
  clicking through the six code boxes in a browser: the submit-on-sixth-digit
  behaviour and the clear-on-submit reset are reasoned about, not observed.
- **A revoked session answers 200 before it redirects.** That is Partial
  Prerendering working as designed — the shell is static, and the redirect
  arrives in the stream. It looks alarming in a terminal, so: the body carries
  `NEXT_REDIRECT` and no data. Verified by checking that a revoked session
  renders zero product rows.
- **No end-to-end tests.** Playwright would be the natural next step, and
  visual-regression screenshots against the prototype would suit a design port.
