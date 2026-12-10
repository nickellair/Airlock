# The admin panel keeps one replica, because waking from zero froze it

**Date:** 10 Dec 2026 · **With:** internal (engineering), after a complaint from Acme · **Channel:** internal

## Summary

Acme reported the admin panel freezing after being left alone for a while. The
cause is the admin's `minReplicas: 0`: after five idle minutes Azure removes
the only replica, and the next request waits about 30 seconds for a new one.
The admin now keeps one replica, like the API. Supersedes the last sentence of
D5 in [Deploying the API](2026-10-22-api-deployment.md) ("The admin stays at
zero").

## What was found

Read-only checks against `rg-airlock-dev` on 7 Dec 2026.

| Check | Result |
|---|---|
| Live scale settings, `ca-airlock-admin-dev` | `minReplicas` 0, `maxReplicas` 3, cooldown 300 s, polling 30 s. Matches `main.bicep` |
| Live scale settings, `ca-airlock-api-dev` | `minReplicas` 1. The API is never cold, so it is not part of the freeze |
| Admin replicas at the time of checking | None |
| Cold starts in the system log, last 30 days | 40, most of them in UAE working hours: 8 on 25 Nov, 7 on 26 Nov |
| One cold start, from the logs | Request held at 04:28:55.6 UTC; Next.js printed "Ready" at 04:29:14.0, 18.4 s later. The time went on placing the replica, pulling the 99 MB image (3.5 s) and creating the container. The readiness probe (5 s delay, then every 10 s) comes on top |
| A request to `/sign-in` with no replica | Connected in 0.19 s, first byte after **28.1 s** |
| The same request with a replica running | First byte after 0.2 s |
| After 4 minutes idle | Replica still there; 0.2 s |
| After the cooldown | Replica removed 5 min 41 s after the last request; the next request took **32.2 s**, the one after it 0.2 s |

This matches what staff see. The browser's request is accepted at once and
then held at the ingress while a replica starts, so DevTools shows every
request pending. When the replica is ready they all complete together.

## Decisions

### D1 · The admin runs at least one replica
- **Decision:** `minReplicas: 1` on `ca-airlock-admin-dev` in `main.bicep`.
  `maxReplicas` stays 3.
- **Why:** it removes the cold start entirely. The alternatives each leave
  someone waiting about 30 seconds:
  - a schedule that keeps a replica only in UAE working hours still freezes
    for anyone working outside them;
  - a longer cooldown (up to an hour) still freezes on the first request of
    the morning and after any long break;
  - a faster readiness probe saves 5 to 10 seconds and leaves about 20.
- **Cost:** the admin is the same size as the API (0.5 vCPU, 1 GiB), so it
  now costs about what the API's always-on replica does, which D5 put at a few
  dollars a month.
- **Status:** ✅ Agreed

### D2 · The change is made in the template, not only on the live app
- **Decision:** `main.bicep` is the source of truth. A hand-run
  `az containerapp update --min-replicas 1` would fix the live app sooner,
  but the next infrastructure deployment would set it back to zero unless the
  template says 1.
- **Status:** ✅ Agreed

## Affects

- `infra/main.bicep`: the admin's `scale` block, and the API's scale comment
  that contrasted the two.
- `infra/README.md`: "Container Apps scales to zero" no longer describes the
  deployment.

## Next steps

- A person with Owner deploys the template (the pipeline rolls images only).
- After the deployment, in the portal: Container Apps → `ca-airlock-admin-dev` →
  Application → Scale → minimum replicas reads 1; Revisions and replicas
  shows one running replica after the panel has been idle for 10 minutes.
