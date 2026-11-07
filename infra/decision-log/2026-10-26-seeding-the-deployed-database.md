# Reseeding the deployed database stops happening over the internet

**Date:** 26 Oct 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

Reseeding `airlock` on `psql-airlock-dev` from a laptop took **35 minutes**
and needed a firewall hole open for the whole of it. Almost none of that was the
database working. The seed issues **one round trip per row** — roughly 30,700 of
them for a full reset — and a residential connection to `uaenorth` costs about
68ms each. 30,700 × 68ms is 35 minutes, which is the whole of it.

Two independent levers, and the cheaper one is not infrastructure.

## Decisions

### D1 · Batch the writes — the fix that works everywhere
- **Decision:** `prisma/seed/steps.ts` writes rows one `upsert` at a time inside
  `for` loops. On the `--reset` path the tables are empty, so those can be
  `createMany` batches instead, turning ~30,700 round trips into a few dozen.
- **Why first:** it shortens the seed everywhere — a developer's laptop, CI, and
  any future in-Azure runner — and costs no new resource, no new permission and
  no new deployment surface. Latency stops mattering when you stop paying it
  30,700 times.
- **What must survive it:** the idempotent path. "Seeding twice changes nothing"
  is asserted by the Database stage, which runs `pnpm db:seed` twice in a row.
  `createMany` is not an upsert, so the batch route belongs behind `--reset`
  with the per-row upserts kept for the unreset path, or `skipDuplicates` used
  deliberately and the second-run assertion re-checked.
- **Status:** ✅ Agreed — app change, recorded here because it is the first half
  of the answer to an infrastructure question.

### D2 · When it must run against the deployed database, run it inside Azure
- **Decision:** a manually-triggered pipeline stage, not a workstation. The
  Migrate stage is the precedent and already proves the shape works: the hosted
  agent has the repo, the Prisma CLI, `tsx` and `prisma.config.ts`, it reads
  `DATABASE_URL` from `airlock-dev-secrets`, and it reaches the database
  through the existing `0.0.0.0` "allow Azure services" rule.
- **What it removes:** the temporary firewall rule. Today reseeding means
  opening the server to one residential IPv4 and remembering to close it; on
  26 Oct that window was open for roughly 55 minutes. A pipeline stage needs no
  hole at all.
- **Honest limit:** a Microsoft-hosted agent is *in Azure* but **not guaranteed
  to be in `uaenorth`**. It will be far better than a home connection and far
  worse than same-region. If the seed is still slow after D1, the sub-millisecond
  option is a Container Apps Job in this resource group — which the runtime image
  cannot run today, because `apps/api/Dockerfile` copies no `prisma/` directory
  and no Prisma CLI. That is the same constraint that put migrations on the agent
  in the first place; see [the API deployment entry](2026-10-22-api-deployment.md).
- **Guard it:** the stage wipes a database. It must be manual-trigger only and
  gated by the `airlock-dev` environment approval, never on a push.
- **Status:** ✅ Agreed

### D3 · `--reset` stays the way environments are brought into line
- **Decision:** when the fixtures change shape, the deployed database is reset
  and reseeded rather than patched.
- **Why:** the seed upserts by natural key and never deletes, so a plain reseed
  rewrites rows but leaves removed ones behind. Dropping three staff accounts by
  hand means fighting foreign keys from order events, import runs and sessions.
  Reset is one command and gives parity with local by construction.
- **What it costs, and the check that makes it safe:** everything added since the
  last seed. Before the 26 Oct reset we counted products whose `imageUrl` pointed
  at `/media/products/` — uploaded photos — and found **0**, which is what made
  the reset free. Run that check every time; blobs in the storage account outlive
  the rows that reference them.
- **Status:** ✅ Agreed — while this database holds demo data only. It stops
  being true the moment it holds anything Acme typed in.

## Open questions

- Is a Container Apps Job worth building for seeding alone? Probably not after
  D1. Revisit if the database ever moves to private networking, which takes the
  hosted agent off the guest list entirely and forces the issue for migrations
  at the same time.

## Next steps

- Batch the `--reset` writes in `prisma/seed/steps.ts` (D1), and re-check that
  the Database stage's second `pnpm db:seed` still reports no changes.
- Add the manual `Seed` stage to `azure-pipelines.yml` (D2), environment-gated.
- Note in `infra/README.md` that reseeding no longer requires a firewall rule
  once that stage exists.

## Implemented, 7 Nov 2026

The `Seed` stage D2 asked for is now in `azure-pipelines.yml`: `trigger: manual`,
`environment: airlock-dev`, with `admin:bootstrap` folded in after the seed.
`Deploy` deliberately does not depend on it, so code still ships without data.
It needs one new value in the `airlock-dev-secrets` group, `ADMIN_PASSWORD`.

**A manual stage may not declare a dependency.** Written with
`dependsOn: Migrate` it failed validation in under two seconds: "Manually
triggered stages cannot have dependencies. Please remove the dependsOn
property." `condition` cannot reference `succeeded()` either, for the same
reason, so the branch check stands alone. Worth knowing before writing another
one, because the failure is instant and reads like a syntax error rather than a
rule.

Losing `dependsOn: Migrate` meant losing the guarantee that migrations had been
applied before rows were written, so the stage now runs `pnpm db:check` as its
first step. That is a better guard than the dependency was: `prisma migrate
diff --exit-code` reads the schema that is actually deployed, rather than
trusting that one stage of one particular run reported success. A database
somebody migrated by hand, or an older run started out of order, fails there
instead of taking fixture rows it has no columns for.

### D3's check is now code, and it was scoped too narrowly

D3 says to count products whose `imageUrl` points at `/media/products/` before
a reset, because blobs outlive the rows that reference them. That check now runs
as a stage step: `pnpm seed:preflight`, which is
`apps/api/prisma/check-seed-safety.ts`. It fails the stage rather than printing
a number, and `SEED_FORCE=1` in the variable group is the deliberate override.

The scoping was the part worth correcting. "Before any `--reset`" is not far
enough. `wipe()` only runs on `--reset`, which makes a plain `pnpm db:seed` read
as safe, and the Database stage running it twice to prove idempotency reinforces
that reading. But idempotent against the fixtures is not the same as harmless to
a database somebody has been using. Every step upserts with `update: fields`,
and those field sets include columns the admin panel owns:

- `product.imageUrl`, reverted to the fixture path. No fixture points at
  `/media/products/`, so every uploaded photo is orphaned. This is the only
  unrecoverable one, and the only one the preflight fails on.
- `client.email`, reverted to the fixture address. This is the column the UAT
  plan says to point at a tester's inbox, so that edit does not survive a
  reseed. The preflight warns.
- `address.removedAt`, set back to null, so an address an Administrator removed
  comes back. Only an Administrator can remove it again. The preflight warns.

Orders are genuinely safe: `seedOrders` skips any `reference` that already
exists rather than upserting, because an order is frozen once placed.

Verified by doing it rather than by reading it. Pointing two products at
`/media/products/` and one client at a different address made the preflight
refuse with a non-zero exit; `SEED_FORCE=1` made it continue; and the restoring
`pnpm db:seed` reverted both edits, which is the behaviour described above
observed directly.

### Still open from Next steps

- Batching the `--reset` writes (D1) is not done.
- `infra/README.md` still does not mention that reseeding no longer needs a
  firewall rule.
