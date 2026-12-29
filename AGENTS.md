# AGENTS.md

airlock: a local-first ordering platform with a model lab. Only `codebase/` is code
(pnpm + Turborepo: NestJS API, Next 16 admin, Expo mobile, shared `packages/contracts`).
`wiki/` is product prose and the decision log; `infra/` is Bicep plus its own decision log.
The domain pack is food distribution for "Acme Foods", a fictitious company.

**All data is synthetic.** No real person, company, phone, address or customer record
anywhere: fixtures, tests, comments or wiki.

## Commands (run from `codebase/`)

```bash
pnpm bootstrap          # first run: install, docker, migrate, seed, build
pnpm dev                # admin :3000, API :3001 (mobile excluded, never in pnpm build either)
pnpm dev:mobile         # Expo, separately
pnpm services           # Postgres on :5433 (not 5432) and Mailpit on :8025
pnpm check              # exactly what CI runs: lint, typecheck, test, build, node version
pnpm --filter admin exec vitest run src/lib/format.test.ts    # one file
pnpm --filter api exec vitest run -t "refuses a code"         # one test by name
DATABASE_URL=... NODE_ENV=test pnpm --filter api test:e2e     # e2e: needs DB, NOT in pnpm test
```

Current state (stage 0): the seed fixtures were removed with the original data, so
`pnpm bootstrap` stops at the seed step and fixture-reading e2e suites cannot run.
Staff sign-in accounts come from `ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter api admin:bootstrap`;
passwords are never in fixtures. With no `SMTP_URL`, sign-in codes print in the API log.
Do not uncomment the `SMTP_URL` line in `.env.example`: that is a real relay that sends
for real. Use `smtp://localhost:1025` (Mailpit) instead.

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
- `wiki/product/` says what is true; `wiki/decision-log/` says why, in dated entries that
  are superseded, never rewritten. Code cites them as "14 Dec 2026 D2"; keep filenames
  and D numbers stable. Open product decisions are flags in
  `apps/admin/src/lib/config/decisions.ts`.
- Infrastructure decisions go in `infra/decision-log/`, not the wiki. `infra/main.bicep`
  is deployed by a human with Owner, never by CI; the pipeline rolls container images only.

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
