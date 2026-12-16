# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

airlock: a local-first ordering platform with a model lab (`wiki/model-lab/`).
The business domain is a swappable pack; the first and only one is food
distribution for Acme Foods, a fictitious organization. Three top-level
directories, and only one of them is code.

| Directory   | What it is                                                  |
| ----------- | ----------------------------------------------------------- |
| `codebase/` | The pnpm + Turborepo monorepo. Everything runnable          |
| `wiki/`     | What the product does and why. Prose, no code               |
| `infra/`    | Bicep templates and the infrastructure decision log         |

Clients are businesses who order through a mobile app. Acme staff work the orders
in a web admin panel. There is no public catalogue and no self sign-up.

**All data is synthetic.** No real person, company, phone number, address or
customer record goes anywhere in the repository: fixtures, tests, comments or
the wiki.

## Commands

Run everything from `codebase/`.

```bash
pnpm bootstrap          # first run: install, docker, migrate, seed, build
pnpm dev                # admin on :3000, API on :3001 (mobile excluded)
pnpm dev:mobile         # Expo, separately
pnpm services           # just Postgres (:5433) and Mailpit (:8025)

pnpm check              # what CI runs: lint, typecheck, test, build, node version
pnpm --filter admin test
pnpm --filter api test
pnpm --filter admin exec vitest run src/lib/format.test.ts   # one file
pnpm --filter api exec vitest run -t "refuses a code"        # one test by name
```

The API's e2e suite needs a database and is **not** part of `pnpm test`:

```bash
DATABASE_URL=... NODE_ENV=test pnpm --filter api test:e2e
pnpm db:verify          # schema drift check plus the whole e2e suite
```

Passwords are never in fixtures. A sign-in account comes from
`ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter api admin:bootstrap`.

## Architecture

**`packages/contracts` is the shared vocabulary.** Zod schemas and types that
the API, the admin and the mobile app all import. Business rules that both ends
must agree on live here, not in either app: the order lifecycle and what each
transition asks for (`order-status.ts`), role and permission defaults
(`staff.ts`). Change a rule here and both ends move together.

**The admin never calls the API from a browser.** `apps/admin/src/lib/api/client.ts`
is `server-only`; every read is a server component and every write is a Server
Action. There is no `NEXT_PUBLIC_` variable anywhere, which is what lets the API
run on internal ingress with no public address.

**Ports with swappable adapters** where the deployment target decides:
`PhotoStorage` (filesystem or Azure Blob, chosen by `MEDIA_BLOB_URL`) and
`MailSender` (log or SMTP, chosen by `SMTP_URL`). Both pick in a module factory
at boot. Add an adapter rather than branching at the call site.

**Money is integer fils.** Never a float, never a Decimal. Orders freeze a copy
of each item's name, packing and price at placement, so changing a price later
never alters an order already placed.

## Rules that are easy to get wrong

**Product pages say what is true; the decision log says why.** `wiki/product/`
describes current behaviour, with a "Not built yet" list on the admin panel
page. `wiki/decision-log/` keeps dated entries that are superseded rather than
rewritten. Code comments cite them as "14 Dec 2026 D2", so keep filenames and
D numbers stable. If code and a product page disagree, one of them is a bug.
Concretely:

- The order lifecycle is Placed, Acknowledged, Delivered. Picklist, shipment
  and invoice numbers are all gone, and Mark as delivered is one click. The
  `Order.invoiceNumber` column is kept, empty and unused.
- Only an Administrator may add, edit or remove a client's delivery address.
- The record is called an **address**. "Branch" means a physical outlet, or a
  column header in Acme's own spreadsheets, and nothing else.

`apps/admin/src/lib/config/decisions.ts` holds the product decisions still
open, as flags.

**Next.js here does not behave like training data.** The admin runs Next 16 with
`cacheComponents: true`. `apps/admin/AGENTS.md` requires reading the bundled docs
in `node_modules/next/dist/docs/` before writing code. Three traps that have each
cost real time:

- An uncached read above a Suspense boundary stops the whole route prerendering.
  Reads are pushed down into their own boundaries for this reason.
- `new Date()` in a component that could be prerendered throws at build. Use
  `await connection()` first.
- `output: "standalone"` copies only `.next/standalone`, `.next/static` and
  `public/`. Anything read from disk at runtime is not in the container, so
  content must be baked in at build and routes must prerender. Check the build's
  route table: `ƒ` (Dynamic) where you expected `◐` is a production failure that
  shows up nowhere else.

**Design tokens.** `apps/admin/src/app/globals.css` is the only file allowed to
contain a hex colour. `pnpm --filter admin lint` fails the build otherwise, and
eslint separately rejects hexes and off-scale radii in `className`. For any UI
style or interaction work, consult the design skills in
`~/.claude/plugins/marketplaces/designer-skills/` first.

**Writing.** Do not use the em dash character anywhere: UI copy, MDX docs, code
comments or commit messages. Restructure the sentence instead.

## Deployment

Nothing in the platform requires a cloud service. Azure is one deployment
target, and the cloud baseline for model tests, via `azure-pipelines.yml`: Check, Database, Image, Migrate, Deploy. The
pipeline rolls container images only. `infra/main.bicep` creates role
assignments, which Contributor cannot do, so **infrastructure is deployed by a
human with Owner**, not by CI. Reasoning for every forced choice is in
`infra/decision-log/`, and new infrastructure decisions belong there rather than
in the wiki.

## Commits

Never commit until the user explicitly approves it. Leave every change
unstaged in the working tree until then: no `git add`, no `git commit`, not
even for a fix that passes every check. Approval covers only the changes it
names, and does not carry over to later work.

One Conventional Commits line, no body, no `Co-Authored-By` trailer. Scope is the
workspace: `feat(admin)`, `fix(api)`, `docs(infra)`.
