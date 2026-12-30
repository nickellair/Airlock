# AGENTS.md

airlock: a local-first procurement platform that proves what local models can do for
organisations that cannot send data to a hosted model. The model lab leads; the platform is
the workload that makes its measurements credible. Only `codebase/` is code
(pnpm + Turborepo: NestJS API, Next 16 admin, Expo mobile, shared `packages/contracts`).

Say **procurement** or **requisitioning**, never commerce. The core is data agnostic, not
domain free: it always runs with a concrete domain pack.

## Direction change in progress (29 Dec 2026)

The repository is mid-way between two framings. Until phase 0 finishes, parts of it still
describe a food distribution ordering app. Where this file and those parts disagree, this
file wins.

- **Read first:** `README.md`. If `philosophy/` exists locally, read `philosophy/plan.md`
  too: it holds the phased plan and every decision made. It is ignored by git on purpose;
  never stage it or copy its contents into a tracked file.
- **Deleted on 29 Dec 2026:** `wiki/product/`, `wiki/decision-log/`, `wiki/model-lab/`, all
  of `infra/`, `azure-pipelines.yml` and `.azure/`. They are in git history. `wiki/lab/`, a fresh
  `wiki/decision-log/` and rewritten `wiki/product/` pages replace them. `wiki/product/`
  says what is true; the decision log says why.
- **No CI at present.** The Azure pipeline went with the rest. `pnpm check` is run by hand
  until a replacement workflow exists.
- **Citations of the old log** ("14 Dec 2026 D2") were removed from the source. Do not add
  new ones. Applied migration files still carry a few in SQL comments: leave them, because
  Prisma checksums applied migrations.
- **Still true of the code:** the behaviour the old wiki described. Only the framing
  changed.

## Data

- **No real person, company, phone, address or customer record anywhere:** fixtures,
  tests, comments or docs. Contact emails stay on reserved domains (`.example`, `.invalid`).
- **Products may come from an open dataset** (USDA FoodData Central, public domain) with
  every brand replaced by an invented one. Clients, people, addresses, prices and order
  history are always generated, from a fixed random seed.
- **Domain packs:** food distribution for "Acme Foods", a fictitious company, is the first
  and its vocabulary is still spread through the code. Maintenance parts is the second.
  Build generators and seams for two packs, not one.

## Local-first rules

- The running system makes no outbound connection: database, API, admin, mobile app and
  model. This is a run-time property. Build-time dependencies (package installs, image
  pulls, EAS mobile builds) do not break it.
- A new run-time dependency on an outside service needs a port with a local adapter that
  is the default.
- The Azure adapters in the API (`azure-model.ts`, blob storage, `@azure/*`) stay as
  optional adapters. Do not extend or remove them, and do not add cloud or frontier-model
  adapters, until the local-first work (phases 0 to 2) is complete.
- A hosted baseline, when built, is off unless configured and is labelled as hosted in its
  run record.
- **The reference machine is a MacBook Air M1 with 8 GB.** Plan for models of roughly 1B to
  3B at 4-bit, one model in memory at a time, on Ollama, llama.cpp or MLX. Do not start
  heavy local jobs (model downloads, training, native mobile builds) without asking.

## Commands (run from `codebase/`)

```bash
pnpm bootstrap          # first run: install, docker, migrate, seed, build
pnpm dev                # admin :3000, API :3001 (mobile excluded, never in pnpm build either)
pnpm dev:mobile         # Expo, separately
pnpm services           # Postgres on :5434 (not 5432) and Mailpit on :8026
pnpm check              # the full gate: lint, typecheck, test, build, node version
pnpm --filter admin exec vitest run src/lib/format.test.ts    # one file
pnpm --filter api exec vitest run -t "refuses a code"         # one test by name
DATABASE_URL=... NODE_ENV=test pnpm --filter api test:e2e     # e2e: needs DB, NOT in pnpm test
```

Current state (phase 0): the seed is generated. `pnpm --filter api fixtures` runs
`packs/food/generate.mjs` and writes `apps/api/prisma/seed-data/*.json` and the sample
price sheet. Both are committed. The JSON is byte-for-byte deterministic and the workbook
is rewritten only when a cell changes, so edit the pack and regenerate, never the output. The pack holds hand-written anchors the tests name (clients, product
codes, order references) plus bulk built from `packs/food/source/usda-sr-legacy.csv`.
The API unit and e2e suites pass on it. Still missing: the mobile demo data
(`apps/mobile/src/lib/data/fixtures/`) and product photos, so mobile lint and typecheck
fail, `pnpm check` is red, and the root `pnpm fixtures` stops at its media step.
Staff sign-in accounts come from `ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter api admin:bootstrap`;
passwords are never in fixtures. With no `SMTP_URL`, sign-in codes print in the API log.
Do not uncomment the `SMTP_URL` line in `.env.example`: that is a real relay that sends
for real. Use `smtp://localhost:1026` (Mailpit) instead.

## Architecture rules

- `packages/contracts` is the shared vocabulary: order lifecycle (`order-status.ts`),
  roles (`staff.ts`). Rules both ends must agree on go there, never in an app.
- The admin never calls the API from a browser. `apps/admin/src/lib/api/client.ts` is
  `server-only`; reads are server components, writes are Server Actions. No
  `NEXT_PUBLIC_` variable anywhere.
- Ports with swappable adapters, chosen in a module factory at boot: `PhotoStorage`
  (`MEDIA_BLOB_URL`), `MailSender` (`SMTP_URL`). Add an adapter, don't branch at call sites.
- Money is integer fils, never a float or Decimal. Orders freeze item name, packing and
  price at placement.
- Turborepo runs in strict env mode: only variables named in `turbo.json` pass through.
  To hand Expo ad-hoc env vars, run `npx expo start` from `apps/mobile` directly.

## Next.js 16 traps (admin)

Read `apps/admin/AGENTS.md` and the bundled docs in `node_modules/next/dist/docs/`
before writing admin code; this Next (`cacheComponents: true`) differs from training data.
- An uncached read above a Suspense boundary stops the whole route prerendering.
- `new Date()` in a prerenderable component throws at build; `await connection()` first.
- `output: "standalone"` ships only `.next/standalone`, `.next/static`, `public/`.
  A route showing `ƒ` (Dynamic) in the build table where you expected `◐` is a
  production failure visible nowhere else.

## Domain rules easy to get wrong

- Lifecycle is Placed, Acknowledged, Delivered. Picklists, shipments and invoice numbers
  are gone; `Order.invoiceNumber` stays as an empty unused column.
- Only an Administrator may add, edit or remove a client's delivery address.
- The record is an **address**; "branch" means a physical outlet or a spreadsheet column
  header, nothing else.
- Open product decisions are flags in `apps/admin/src/lib/config/decisions.ts`.
- The new decision log uses dated entries that are superseded, never rewritten.
- Nothing is deployed from this repository by an agent, and no `az` command is run.

## Style

- Hex colours only in `apps/admin/src/app/globals.css`; eslint and the admin lint fail
  otherwise, including hexes and off-scale radii in `className`.
- No em dash character anywhere: UI copy, docs, comments, commit messages.

## Commits

Never `git add` or `git commit` until the user explicitly approves; approval covers only
the changes it names. One Conventional Commits line, no body, no trailers; scope is the
workspace: `feat(admin)`, `fix(api)`, `docs(infra)`.

## Managed instruction files

`codebase/AGENTS.md` (Turborepo) and `apps/admin/AGENTS.md` (Next.js) contain
tool-managed blocks that regenerate if removed; keep them committed. `apps/mobile/AGENTS.md`
has the Expo rules: `npx expo install` for dependencies, never hand-edit `ios/`/`android/`.
