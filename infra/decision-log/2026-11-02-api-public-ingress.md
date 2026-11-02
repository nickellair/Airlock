# The API goes on the public internet so the customer app can reach it

**Date:** 2 Nov 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

The customer app is going to UAT as an installable Android build. React Native
bakes `EXPO_PUBLIC_API_URL` into its bundle at build time, and a phone has
nothing to resolve an `.internal.` name with, so there was no way to ship one
against this API while its ingress stayed internal.

[D1 of 22 Oct](2026-10-22-api-deployment.md) called this out when internal
ingress was chosen, named the exit, and set the price: *"the API has no CORS
configuration and no rate limiting today, so putting it on the public internet
is more than a one-line change. Do both in the same pass."* That entry's own
open question was whether the mobile app shipped before or after the flip. It
ships after. This entry supersedes D1.

The flip turned out to be more than one line for a reason that was not the one
recorded, which is the part worth reading below.

## Decisions

### D1 · `external: true` on the API, with the auth endpoints throttled first
- **Decision:** the API container app has a public FQDN. Per-IP rate limiting
  landed in the same change, on `POST /auth/code`, `POST /auth/code/verify` and
  `POST /auth/password`.
- **Why those three:** they are the entire unauthenticated surface. Everything
  else is behind `SessionGuard`, `StaffGuard` or `ClientGuard`. What a public
  address newly allows is asking for codes at address after address, each one
  sending mail and writing a `SignInEvent` row, and working a password list
  against the staff branch.
- **The limits are per IP, and one of those IPs is the admin panel.**
  `apps/admin/src/lib/auth/sign-in.ts` is `server-only`, so every staff sign-in
  in the company arrives from the admin container's single address and shares a
  single budget. That is why the numbers are tens per ten minutes rather than
  single digits, and why the guard is attached per route and never as an
  `APP_GUARD`: a global per-IP limit would have metered every server-side read
  the admin makes, through the one address it makes them from.
- **Status:** ✅ Agreed

### D2 · The flip was never one line, and not for the reason D1 said
- **Decision:** `apiInternalFqdn` became `apiFqdn`, derived as
  `<app>.<domain>` rather than `<app>.internal.<domain>`.
- **Why it matters:** `main.bicep` already documented that Container Apps FQDNs
  are deterministic and differ by ingress mode. The admin reads `API_URL` from
  that derived name. Flipping `external` on its own would have left the admin
  pointed at a name that no longer resolves, so a deployment whose only
  intended change was letting a phone in would have taken every staff-facing
  read down with it. Nothing would have caught it before production: the
  pipeline's API check cannot curl an internal app, and the admin's check hits
  `/sign-in`, which renders without touching the API.
- **Status:** ✅ Agreed

### D3 · No CORS, deliberately, despite D1 of 22 Oct asking for it
- **Decision:** `main.ts` still calls no `enableCors`.
- **Why:** the requirement was written assuming a browser client. A React
  Native `fetch` is not subject to the same-origin policy and sends no
  preflight, and the API sets no cookies at all
  (`session.guard.ts`: bearer header, *"there is no CSRF surface on it"*). CORS
  would permit something that nothing is currently asking to do.
- **What it costs:** the first browser client that is not the admin will need
  this, and will fail in a way that looks like a network error until somebody
  remembers. Hence this entry.
- **Status:** ✅ Agreed

### D4 · `allowInsecure: false`, and a trusted-proxy hop count
- **Decision:** plaintext ingress is off, and the API container sets
  `TRUST_PROXY_HOPS=1`.
- **Why insecure had to go:** it was permitted because the managed certificate
  does not cover the two-label `.internal.` name and the traffic never left the
  environment. Neither holds now, and Android release builds block cleartext by
  default regardless.
- **Why the hop count is configuration:** Express needs it to work `req.ip`
  back out of `X-Forwarded-For`, and the new limits count per IP. Both failure
  modes are silent. Too low and every caller looks like the ingress and shares
  one budget; too high and a caller forges an address and mints its own. It is
  deliberately not `callerIp` in `auth/device.ts`, which reads the other end of
  the header for a history row and says in its own comment that it must not be
  reused for a rate limit.
- **Verify after deploy, do not assume:** two callers on different addresses
  must throttle independently.
- **Status:** ✅ Agreed

## Open questions

- Mail bombing one known address is still bounded only by the 30 second resend
  window, which is 120 messages an hour. Tightening it means changing a resend
  affordance the sign-in screen was designed around. Worth a per-address hourly
  ceiling separate from the resend timer.
- The pipeline's API smoke test still stands in the control plane's probe view
  for a real request, because an internal app could not be curled. It can be
  curled now. `azure-pipelines.yml` and the comment at `main.bicep` both say
  otherwise and are now stale.
- There is no WAF and no Front Door in front of this. Throttling the three open
  endpoints is the whole of the defence.

## Next steps

- Deploy the template, by hand, with Owner. `az deployment group create` is the
  only way infrastructure changes land; CI rolls images only.
- Record the resulting FQDN. It is the value an EAS build bakes in, and no
  production hostname is written down anywhere in this repo today.
- Update `infra/README.md`, whose "What is deliberately missing" section still
  says the mobile app cannot reach the API.
