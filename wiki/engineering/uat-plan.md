# UAT: connecting the customer app to the deployed platform

What has to be true before a tester can install an Android build, place an order
on a phone, and have Acme staff see it in the admin panel. Written down because
most of the work is not in the app: it is ingress, DNS and data.

**Status as of 4 Nov 2026.** Workstream 1 has landed in code and is waiting on a
deploy. Everything else is open.

## Remaining work

Tick as each is verified. Ordering matters only where noted; the Brevo item has
DNS lead time, so it should run alongside everything else rather than after.

**Blocking, and owned outside engineering**

- [ ] Verify `acmefoods.example` in Brevo. No client can sign in on a device until
      this passes, and there is no workaround. Confirm by checking Brevo's own
      transactional log, not ours: the API returns `202` either way.

**Infrastructure, one approved command each**

- [ ] Deploy the Bicep so the ingress flip, `allowInsecure: false` and
      `TRUST_PROXY_HOPS` take effect. Committed already; CI rolls images only.
- [ ] Record the resulting API FQDN. No production hostname exists anywhere in
      this repo, and Workstream 3 bakes this value into the build.
- [ ] Verify `TRUST_PROXY_HOPS`: two callers on different addresses must
      throttle independently. Wrong either way and it fails silently.
- [ ] Rotate `ACME_PG_PASSWORD`. Coordinate the password manager, the environment
      `infra/dev.bicepparam` reads, and the `airlock-dev-secrets` variable
      group together, or the pipeline's `DATABASE_URL` stops matching.

**Workstream 2, data**

- [ ] Add a manually triggered, environment-gated `Seed` stage to
      `azure-pipelines.yml`, with `admin:bootstrap` folded in.
- [ ] Run it, then point one client's email at an inbox the tester controls.
- [ ] Confirm that client's approved range is non-empty. An empty range signs in
      fine and fails only at checkout.

**Workstream 3, the APK**

- [ ] `eas init` to link an Expo project.
- [ ] Add a `uat` profile: `android.buildType: "apk"`, `node: "24.21.0"`, and
      both `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_AUTH_MODE: "api"`.
- [ ] Add an `eas-build-post-install` hook building `@app/contracts`.
- [ ] `npx expo install --check` before the first prebuild.

**Workstream 4, release-build holes**

- [ ] Guard the `/dev` long-press in `src/app/index.tsx` behind `__DEV__`.
- [ ] Decide whether `?state=` harnesses ship in a release build.
- [ ] Make a misconfigured build fail loudly instead of silently serving
      fixtures from `src/lib/config.ts`.

**Known defects, not blockers**

- [ ] Choosing a delivery address has no effect. The cart always sends
      `addresses[0]`, and `address.tsx` discards the selection on `router.back()`.

**Local environment**

- [ ] Remove `export NODE_ENV=development` from `~/.zprofile`. It makes
      `next build` load React's development build during prerender, which fails
      as `Cannot read properties of null (reading 'useContext')` on
      `/_global-error`. Until then, prefix with `env -u NODE_ENV`.

## The five blockers

Each was verified in code rather than assumed.

| #   | Blocker                                                             | Evidence                                                                                 | State                       |
| --- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------- |
| 1   | The API had no public address                                       | `infra/main.bicep` ingress                                                               | Fixed in code, not deployed |
| 2   | No rate limiting, and the flip was gated on it                      | no throttler dependency, no `APP_GUARD`                                                  | Done                        |
| 3   | Every EAS profile ships the offline demo, and none builds an `.apk` | `codebase/apps/mobile/eas.json`                                                          | Open                        |
| 4   | The deployed database is empty                                      | `azure-pipelines.yml` Migrate runs `db:deploy` and `db:check`, never `db:seed`           | Open                        |
| 5   | Client sign-in needs working email, which is unverified             | [decision log, 21 Oct](../../infra/decision-log/2026-10-21-email-sender-not-verified.md) | Open, owner task            |

**Blocker 5 has no workaround and should be started first,** because DNS has
lead time and nothing downstream can be tested without it. Sign-in codes are
HMAC-SHA256 at rest, clients have no password branch, and production refuses to
boot without `SMTP_URL`, so there is no way to read a code out of a log.

Current DNS for `acmefoods.example`: SPF exists but names only Microsoft 365
(`include:spf.protection.outlook.com`), DMARC is `p=none`, and no Brevo DKIM
selector is published. The records come from Brevo's own panel. If it asks for
an SPF include, **edit the existing record**; a second `v=spf1` record is a
permanent error that breaks all mail, Microsoft's included.

## What the admin panel needs: nothing

Worth stating because it was the main open question. Every API read in the admin
is `cache: "no-store"` (`codebase/apps/admin/src/lib/api/client.ts`), the only
`"use cache"` in the app is the MDX docs loader, and `/orders` keeps its reads
below Suspense boundaries. A new order appears on any fresh request, with no
redeploy and no cache purge.

The caveat is that nothing pushes or polls. A staff member sitting on `/orders`
sees nothing until they reload, change a filter or navigate. That was accepted
for UAT rather than fixed.

## Workstream 1 · Harden, then expose the API · done in code

Commits `874e9e1` and `7a18ff2`.

Per-IP rate limiting now covers the three endpoints that take no session:
`POST /auth/code`, `/auth/code/verify` and `/auth/password`. Everything else is
behind a guard. See `codebase/apps/api/src/auth/throttle.ts` for why the limits
are tens per ten minutes rather than single digits: the admin calls the API
server-side, so every staff sign-in in the company shares one address, and a
global `APP_GUARD` would have metered the whole admin panel.

The ingress flip itself is four coordinated changes, not one. Flipping
`external` alone would have pointed the admin at an FQDN that no longer
resolves, because Container Apps names differ by ingress mode and the admin's
`API_URL` is derived from that name. Reasoning is recorded in
[the ingress entry](../../infra/decision-log/2026-11-02-api-public-ingress.md).

**Outstanding:** the deploy. Infrastructure is applied by a human with Owner,
never by CI. Afterwards, record the resulting FQDN, because no production
hostname is written down anywhere in this repo.

## Workstream 2 · Load UAT data

The deployed database has migrations only, so no products, clients or staff.

[D2 of 26 Oct](../../infra/decision-log/2026-10-26-seeding-the-deployed-database.md)
is binding: seeding the deployed database runs **inside Azure as a manually
triggered, environment-gated pipeline stage**, never from a workstation. The
only Postgres firewall rule allows Azure services, not arbitrary client IPs.

1. Add a `Seed` stage to `azure-pipelines.yml` modelled on `Migrate`: manual
   trigger, `environment: airlock-dev`, variable group
   `airlock-dev-secrets`.
2. Fold `pnpm admin:bootstrap` into it. Seeded staff rows carry no password by
   design, and the script has the same firewall constraint as the seed.
3. Before any `--reset`, count products whose `imageUrl` points at
   `/media/products/`. Non-zero means uploaded photos would be orphaned.
4. Point one client's email at an inbox the tester controls, through
   `/clients/[clientId]` in the admin. Seeded client domains are fictional and
   will bounce.

Two traps worth an afternoon each:

- `findSubject` checks **Staff before Client**. If the tester's address exists
  in both tables they get a staff session and `/me/*` answers "This is a
  customer endpoint." Keep the tester's address distinct from the
  `admin:bootstrap` one.
- A client with no approved range signs in fine and fails only at checkout.
  There is no per-product "add to range" control in the admin;
  `addApprovedProducts` has no callers and the spreadsheet import is the only
  wired path. Seeding supplies the range, so verify it landed.

## Workstream 3 · Make EAS produce a UAT APK

`codebase/apps/mobile/eas.json` has never been edited since scaffolding.

1. `eas init`. There is no project linkage, and `appVersionSource: "remote"`
   plus `autoIncrement` both need server-side version state.
2. Add a `uat` profile: `distribution: "internal"`,
   `android.buildType: "apk"` (no profile sets this, so every build today is a
   non-sideloadable `.aab`), `node: "24.21.0"`, and **both**
   `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_AUTH_MODE: "api"`. Missing either
   silently ships the fixture demo.
3. Add an `eas-build-post-install` hook running
   `pnpm --filter @app/contracts build`. The package's `dist/` is gitignored and
   mobile imports it from 10+ files. Turborepo builds it for `pnpm dev:mobile`,
   but `eas build` is a clean cloud checkout with no Turborepo in the path, so
   Metro will fail to resolve it.
4. Run `npx expo install --check` before the first prebuild.
   `react-native-gesture-handler` and `react-native-worklets` have both drifted
   outside the SDK's expected range. Expo Go hides this by using its own
   compiled copies; a prebuild compiles whatever is in `node_modules`.
5. Let EAS generate the keystore, and record that it exists, because every later
   build has to reuse it.

## Workstream 4 · Close the release-build holes

1. `src/app/index.tsx` long-presses into `/dev` with **no `__DEV__` guard**. The
   Account entry is guarded; this one was missed. With `scheme: "airlock"`
   registered it is deep-linkable too, so decide whether that route ships.
2. `src/lib/use-screen-state.ts` reads `?state=` with no guard across six
   screens. It fails safe, but a tester can force `?state=offline` against live
   data and report it as a bug.
3. `src/lib/config.ts` falls back to `localhost` and `dev` mode **silently** if
   the build-time variables are absent. Combined with blocker 3, a broken UAT
   build looks entirely functional while serving bundled fixtures. A startup
   assertion or a visible build banner is the highest-value safety net here.

## Verification, end to end

1. `curl https://<api-fqdn>/me/products` returns **401**: reachable and guarded.
2. Exceed the auth limit and get **429** with `code: "rate_limited"`.
3. Request a code for the tester's address and confirm it arrives. Check
   **Brevo's transactional log, not ours**: the API returns `202` whether or not
   Brevo accepted it, which is the whole reason blocker 5 went unnoticed.
4. Sideload the `.apk` and sign in. Shop must show the **seeded catalogue**. If
   Acme Frozen beef and lamb appear, the build is in demo mode.
5. Place an order: `201` and an `AC-` reference.
6. Staff reload `/orders`: the order is row one, newest first.
7. The phone's Orders tab lists it, and another client gets a **404** for it.

## Risks

- The subscription is a **Free Trial with `spendingLimit: On`**, which
  deprovisions running resources when credit or the 30 day window runs out. It
  can delete the environment mid-test. Check remaining credit before scheduling.
- `infra/main.bicep` re-supplies the Postgres password on every run, so a deploy
  with a different `ACME_PG_PASSWORD` silently rotates the database out from under
  the pipeline's `DATABASE_URL`. There is no technical guard.
- There is no WAF. Throttling the three open endpoints is the whole defence.
- Testers must enable installs from unknown sources.
