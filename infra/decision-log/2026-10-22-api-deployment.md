# Deploying the API: three forced choices

**Date:** 22 Oct 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

The API, a Postgres Flexible Server and an error alert join `infra/main.bicep`.
Three of the shapes in that template look like preferences and are not — they
are the only options the current environment allows. Recorded so a future
reader does not "fix" them and discover why they were that way.

## Decisions

### D1 · The API has internal ingress only
- **Decision:** `external: false` on `ca-airlock-api-*`. The API has no public FQDN.
- **Why it works:** every admin-to-API call is server-side. `lib/api/client.ts`
  is `server-only`, there is no `NEXT_PUBLIC_` variable anywhere in the admin,
  and the product photo proxy streams bytes through the Next server using
  relative URLs. Nothing in a browser ever needs the API's address.
- **What it costs:** the React Native app bakes `EXPO_PUBLIC_API_URL` into its
  bundle at build time, so **a device cannot reach this API at all**. Mobile is
  blocked until ingress is flipped.
- **The exit:** `external` is updatable in place — the FQDN changes, nothing is
  recreated. But the API has **no CORS configuration and no rate limiting**
  today, so putting it on the public internet is more than a one-line change.
  Do both in the same pass.
- **Status:** ✅ Agreed

### D2 · Postgres is publicly addressable, behind the "allow Azure services" rule
- **Decision:** `publicNetworkAccess: Enabled` plus a `0.0.0.0-0.0.0.0`
  firewall rule.
- **Why, and it is not a preference:** the Container Apps environment was
  created without a VNet, and `vnetConfiguration` is **immutable**. Private
  access would mean destroying and recreating the environment *and* the admin
  container app with it, changing the admin's URL, to avoid one firewall rule.
- **Why the rule cannot be narrowed:** it covers two callers whose addresses
  cannot be listed. A Consumption environment's outbound IPs are not
  contractually stable, and the Microsoft-hosted agent that runs migrations is
  an Azure IP that changes per run. Pinning it to the environment's static IP
  `20.174.211.75` would break the Migrate stage.
- **Stated plainly:** any resource in any Azure tenant may *attempt* to
  authenticate. Credentials are still required. The mitigations are a long
  random password and nothing else.
- **The real end state** is Entra-only Postgres auth (`passwordAuth: Disabled`)
  with the API's managed identity, which removes the password entirely. That is
  an application change in `PrismaService` plus a migration story for the CLI,
  and it is better than any firewall arrangement.
- **Status:** ⛔ Forced

### D3 · Photo storage stays deferred — **superseded 26 Oct 2026**
- **Decision:** no storage account, no volume mount. `MEDIA_ROOT` is set to
  `/tmp/acme-media`.
- **Why set it explicitly if it is ephemeral anyway:** the default `./media`
  resolves to `/app/apps/api/media`, created by `COPY` and owned by root, which
  the `node` user cannot `mkdir` into. Left alone the first upload fails with
  `EACCES` — a permissions mystery rather than the documented impermanence.
  `/tmp` makes the limitation behave the way the documentation says it does.
- **What is lost:** photos vanish on every revision, and with two replicas a
  photo uploaded to one is a 404 on the other. `Product.imageUrl` survives in
  Postgres and points at bytes that are gone.
- **Status:** ⏳ Temporary — **done**. Superseded by
  [Blob Storage for product photos](2026-10-26-blob-storage.md), which was the
  exit condition this entry named.

### D4 · Migrations run on the pipeline agent, not in the environment
- **Decision:** a `Migrate` stage running `pnpm db:deploy`, between `Image` and
  `Deploy`.
- **Why not a Container Apps Job:** the deployed image **cannot** run
  migrations. `apps/api/Dockerfile`'s runtime stage installs production
  dependencies only, so it has no `prisma/` directory and no Prisma CLI. A job
  would need a second image built and pushed for the purpose.
- **Why the agent can reach the database:** D2's blanket firewall rule. The two
  decisions are coupled — narrowing the rule breaks migrations.
- **Rejected outright:** adding `prisma` to the API's runtime dependencies.
  Somebody will propose it to make `az containerapp exec` work. It drags a query
  engine into the image and gives the process serving public traffic the
  ability to `DROP TABLE`.
- **Status:** ✅ Agreed

### D5 · The API runs one replica, unlike the admin
- **Decision:** `minReplicas: 1`, `maxReplicas: 2`. The admin stays at zero.
  *(Superseded in part, 10 Dec 2026: the admin keeps one replica too. See
  [the admin replica entry](2026-12-10-admin-keeps-one-replica.md).)*
- **Why not zero:** internal ingress means the pipeline cannot curl the API, so
  the deploy check falls back to the control plane's health state — which
  reports nothing when there is no replica to probe. The admin's server-side
  fetch also has no timeout and no retry, so a cold start is a slow page with
  no feedback.
- **Why not three:** `pg`'s pool defaults to 10 connections per replica against
  roughly 35 on a B1ms, which must leave room for a migration run, the bootstrap
  script and somebody's `psql` session. Note that `?connection_limit=` is a
  Prisma-engine parameter the `pg` adapter **ignores**, so the pool cannot be
  tuned from configuration — it is a code change in `PrismaService`.
- **Cost:** the API is now always-on, a few dollars a month on top of Postgres,
  which cannot scale to zero either.
- **If anyone sets this back to zero** to save money, the deploy verification
  silently stops meaning anything.
- **Status:** ✅ Agreed

## Open questions

- D3 of the Free Trial entry now has teeth. Expiry used to cost a registry and
  two stateless apps; it now takes **a database with real credentials and data,
  and the restore window with it**. Who owns the conversion, and by when? A
  dump exists as of 25 Oct, so the data survives — the subscription, the
  registry and both apps do not.
- **Three seeded staff are Administrators in a deployed environment.**
  `sam@acmefoods.example` carries all six permissions including `manageUsers`;
  `alex@` and `jordan@` carry four and two. None has a password, and mail is
  broken, so none can sign in today — but all three become reachable the moment
  the Brevo sender domain is verified. They are invented people from the
  fixtures. Decide whether the seed should create staff at all outside local
  development, before DNS makes the question urgent.
- Does the mobile app ship before or after the ingress flip in D1? That decides
  whether CORS and rate limiting are this quarter's work.

## Next steps

- ~~`pg_dump` immediately after the administrator is bootstrapped~~ — done
  25 Oct 2026. The database was seeded (24,000 rows), the administrator
  bootstrapped, and a custom-format dump taken and verified with
  `pg_restore --list`. Dumps live in `infra/backups/`, which is **gitignored**:
  they carry every row, password hashes included. Taking another one means
  re-adding a laptop firewall rule first, because the operator rule added for
  this is removed again — see D2.
- ~~Register `microsoft.insights` before the first deployment~~ — done and
  verified 22 Oct 2026. `enableAlerts` stays as the escape hatch for a new
  subscription, which starts with nothing registered.
- Note the connection-pool limit in `apps/api/src/prisma/prisma.service.ts` so
  the next person does not discover it at 30 connections.
