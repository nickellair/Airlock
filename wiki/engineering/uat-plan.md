# UAT: connecting the customer app to the deployed platform

What has to be true before a tester can install an Android build, place an order
on a phone, and have Acme staff see it in the admin panel. Written down because
most of the work is not in the app: it is ingress, DNS and data.

**Status as of 7 Nov 2026.** Workstreams 1 and 4 are done, and Workstream 1 is
deployed and verified against the live API. Workstream 2 is the critical path
now: the deployed database holds migrations only, so no account exists for any
address and nothing downstream can be tested until the gated `Seed` stage runs.

## Remaining work

Tick as each is verified. Ordering matters only where noted; the Brevo item has
DNS lead time, so it should run alongside everything else rather than after.

**Mail, owned outside engineering · downgraded from blocking**

- [x] Get a sender Brevo will accept. `app@acmefoods.example` is verified as a
      single sender, and `MAIL_FROM` was deployed pointing at it on 7 Nov. That
      removes the reason mail was rejected outright, though no send has been
      observed yet, for the reason in the next item. This was previously
      recorded as "no client can sign in until
      `acmefoods.example` is verified, and there is no workaround", which was
      wrong: single-sender verification is a workaround, and it is in place.
- [ ] Test actual delivery once Workstream 2 has seeded an account. Nothing
      sends today for a reason unrelated to Brevo: `requestCode` returns before
      it issues a code when the address has no account, and the deployed
      database has none. Confirm in Brevo's own transactional log, not ours,
      because the API returns `202` either way. Check the Junk folder.
- [ ] Authenticate the domain in Brevo, which is the real fix and still
      outstanding. Until DKIM is `acmefoods.example`'s rather than Brevo's
      default, DMARC does not align and placement is not guaranteed. This is now
      a deliverability risk to watch, not a blocker to wait on.

**Infrastructure, one approved command each**

- [x] Deploy the Bicep so the ingress flip, `allowInsecure: false` and
      `TRUST_PROXY_HOPS` take effect. Applied 7 Nov as
      `acme-ingress-flip-20261107`, pinned to image tag `20261107.1` rather than
      the `latest` that `dev.bicepparam` defaults to.
- [x] Record the resulting API FQDN. It is
      `https://ca-airlock-api-dev.example.uaenorth.azurecontainerapps.io`,
      and the canonical copy with its verification evidence is in
      [the ingress entry](../../infra/decision-log/2026-11-02-api-public-ingress.md).
- [x] Verify `TRUST_PROXY_HOPS`: two callers on different addresses must
      throttle independently. Verified in both directions, including that a
      forged `X-Forwarded-For`, `X-Real-IP` or `X-Azure-ClientIP` cannot mint a
      fresh budget.
- [ ] Rotate `ACME_PG_PASSWORD`, `ACME_AUTH_SECRET`, `ADMIN_PASSWORD` and the Brevo
      SMTP key. All four are in local chat transcripts, now on two machines.
      Rotating the Postgres password means the password manager, the environment
      `infra/dev.bicepparam` reads, and the `airlock-dev-secrets` variable
      group moving together, or the pipeline's `DATABASE_URL` stops matching.

**Workstream 2, data**

- [x] Add a manually triggered, environment-gated `Seed` stage to
      `azure-pipelines.yml`, with `admin:bootstrap` folded in. Written and
      checked, not yet run.
- [ ] Add `ADMIN_PASSWORD` to the `airlock-dev-secrets` variable group, 10 to
      200 characters. It is the only new value the stage needs, and the stage
      fails without it.
- [ ] Run the stage, then point one client's email at an inbox the tester
      controls. In that order: the seed overwrites `client.email`, so the edit
      does not survive a later run.
- [ ] Confirm that client's approved range is non-empty. An empty range signs in
      fine and fails only at checkout.

**Workstream 3, the APK**

- [ ] `eas init` to link an Expo project.
- [ ] Add a `uat` profile: `android.buildType: "apk"`, `node: "24.21.0"`,
      `EXPO_PUBLIC_AUTH_MODE: "api"` and `EXPO_PUBLIC_API_URL` set to the FQDN
      recorded above.
- [ ] Add an `eas-build-post-install` hook building `@app/contracts`.
- [ ] `npx expo install --check` before the first prebuild.

**Workstream 4, release-build holes** · code complete in `946de5b`

- [x] Guard the `/dev` long-press in `src/app/index.tsx` behind `__DEV__`.
- [x] Decide whether `?state=` harnesses ship in a release build. They do not:
      `use-screen-state.ts` returns the fallback outright when `__DEV__` is
      false, so the query parameter is inert rather than merely undocumented.
- [x] Make a misconfigured build fail loudly instead of silently serving
      fixtures from `src/lib/config.ts`. The sign-in screen carries a visible
      "Demo build" marker whenever the build is not in api mode.
- [ ] Confirm both `__DEV__` guards in the first APK. Expo Go runs a dev bundle,
      so neither guard can be observed until a release build exists, which makes
      this a Workstream 3 dependency rather than a Workstream 4 one.

**Known defects, not blockers**

- [ ] Choosing a delivery address has no effect. The cart always sends
      `addresses[0]`, and `address.tsx` discards the selection on `router.back()`.
- [ ] There is no `GET /me/profile`, so the app cannot show a client their own
      payment terms or account manager. `/me` serves products, addresses and
      orders only, and the sign-in response carries just id, code, name and
      email. Those two rows are hidden in api mode rather than filled from the
      bundled fixture, which would have stated one client's terms as another's.
      Adding the route is a change to `useSessionClient` and nowhere else.

**Local environment**

- [x] Removed `export NODE_ENV=development` from `~/.zprofile`. It made
      `next build` load React's development build during prerender, which failed
      as `Cannot read properties of null (reading 'useContext')` on
      `/_global-error`. Worth knowing if it reappears: the symptom points at the
      app, the cause is the shell. `env -u NODE_ENV` is the workaround.

## The five blockers

Each was verified in code rather than assumed.

| #   | Blocker                                                             | Evidence                                                                                 | State                       |
| --- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------- |
| 1   | The API had no public address                                       | `infra/main.bicep` ingress                                                               | Done, deployed and verified |
| 2   | No rate limiting, and the flip was gated on it                      | no throttler dependency, no `APP_GUARD`                                                  | Done                        |
| 3   | Every EAS profile ships the offline demo, and none builds an `.apk` | `codebase/apps/mobile/eas.json`                                                          | Open                        |
| 4   | The deployed database is empty                                      | `azure-pipelines.yml` Migrate runs `db:deploy` and `db:check`, never `db:seed`           | Seed stage written, not run |
| 5   | Client sign-in needs working email, which had no sender             | [decision log, 21 Oct](../../infra/decision-log/2026-10-21-email-sender-not-verified.md) | Sends; placement unproven   |

**Blocker 5 was recorded as having no workaround. That was wrong,** and the
correction matters because it was the reason to hold everything else. Verifying
`app@acmefoods.example` as a single sender is a workaround, it is done, and
`MAIL_FROM` has pointed at it since 7 Nov. No send has been observed yet,
because nothing can send until an account exists, but the reason mail was
rejected outright is gone. What is still missing is domain authentication, which
affects whether a code lands in the inbox or the Junk folder, not whether it is
accepted.

Why there is still no way around mail itself: sign-in codes are HMAC-SHA256 at
rest, clients have no password branch, and production refuses to boot without
`SMTP_URL`, so a code cannot be read out of a log. Hardcoding one for the demo
does not work either. The container runs `NODE_ENV=production`, so the usual
dev-only guard is inert there, and `verifyCode` does not distinguish staff from
client, so any bypass wide enough to help a tester would also accept a
password-free staff session on a public endpoint.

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

**Deployed 7 Nov 2026** by hand with Owner, as infrastructure always is. The
resulting address is `https://ca-airlock-api-dev.example.uaenorth.azurecontainerapps.io`.
The limiter was then verified against the live API rather than assumed: 20
requests to `POST /auth/code` returned 202, the next three returned 429 with
`code: "rate_limited"`, forged client-address headers did not reset the budget,
and a second address answered 202 while the first was still throttled.

## Workstream 2 · Load UAT data

The deployed database has migrations only, so no products, clients or staff.

[D2 of 26 Oct](../../infra/decision-log/2026-10-26-seeding-the-deployed-database.md)
is binding: seeding the deployed database runs **inside Azure as a manually
triggered, environment-gated pipeline stage**, never from a workstation. The
only Postgres firewall rule allows Azure services, not arbitrary client IPs.

The stage exists as of 7 Nov: `trigger: manual`, `environment: airlock-dev`,
five steps after the usual Node setup. What is left is running it.

It declares no `dependsOn`, because Azure DevOps rejects a manual stage that
has one. `pnpm db:check` runs first instead, which asserts the deployed schema
matches the migrations and is the stronger check anyway.

1. ✅ The `Seed` stage, modelled on `Migrate`. `Deploy` deliberately does not
   depend on it, so code still ships without data, and a manual stage can be
   started against an earlier run without rebuilding.
2. ✅ `admin:bootstrap` folded in, after the seed rather than before. It targets
   `app@acmefoods.example` on purpose, which is the single row in `staff.json`:
   that row claims a password but carries no hash, because the seed writes
   `passwordSetAt` and never a credential. Bootstrapping a different address
   would leave two Administrators, one unable to sign in.
3. ✅ The uploaded-photo count is now a step rather than a thing to remember:
   `pnpm seed:preflight` fails the stage instead of printing a number.
   `SEED_FORCE=1` in the variable group is the deliberate override.
4. Add `ADMIN_PASSWORD` to the variable group, then run the stage and approve
   the environment.
5. Point one client's email at an inbox the tester controls, through
   `/clients/[clientId]` in the admin. Do this after seeding, not before.

Three traps worth an afternoon each:

- `findSubject` checks **Staff before Client**. If the tester's address exists
  in both tables they get a staff session and `/me/*` answers "This is a
  customer endpoint." Keep the tester's address distinct from the
  `admin:bootstrap` one.
- A client with no approved range signs in fine and fails only at checkout.
  There is no per-product "add to range" control in the admin;
  `addApprovedProducts` has no callers and the spreadsheet import is the only
  wired path. Seeding supplies the range, so verify it landed.
- **A reseed is not a no-op against a database in use, and it reads like one.**
  `wipe()` only runs on `--reset`, and CI seeds twice to prove idempotency, so
  plain `pnpm db:seed` looks harmless. Every step upserts with `update: fields`,
  and those field sets include `product.imageUrl` (reverting uploaded photos to
  the fixture path and orphaning the blobs), `client.email` (reverting the
  tester redirection) and `address.removedAt` (resurrecting a removed address).
  Orders are the exception and are genuinely safe, because `seedOrders` skips an
  existing `reference` rather than upserting. `seed:preflight` now fails on the
  first of those and warns on the other two.
- **Two of the 2133 seeded client addresses used to be real domains.** Fixed on
  7 Nov: the two pilot clients now carry `.invalid` like the other 2131, so no
  address in the fixtures can route. This mattered only once mail could leave
  the environment, because requesting a code for a client address sends it to
  whoever owns that domain. The same edit covered the client import template,
  whose example rows were real-looking too and become real client records if
  somebody imports the template without replacing them. Change these in
  `apps/api/scripts/build-fixtures.mjs`, never in the generated JSON.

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

## Workstream 4 · Close the release-build holes · done

Closed in `946de5b`, with the four manual tests in the section above passed on a
physical Android device. One item carries over to Workstream 3: neither
`__DEV__` guard can be observed in Expo Go, because it runs a development
bundle, so both need confirming in the first APK.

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

1. ✅ `curl <api-fqdn>/me/products` returns **401**: reachable and guarded.
2. ✅ Exceed the auth limit and get **429** with `code: "rate_limited"`.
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
