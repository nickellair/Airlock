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
