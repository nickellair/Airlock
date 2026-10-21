# Email sender is not verified, and what that costs

**Date:** 21 Oct 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

Brevo is wired and authenticating, but `acmefoods.example` is not verified as a
sending domain, so Brevo **accepts messages over SMTP and then rejects them**:

> Sending has been rejected because the sender you used
> no-reply@acmefoods.example is not valid. Validate your sender or authenticate
> your domain.

Accepted for now. Recorded because the failure is invisible from the
application's side — the API logs a successful send and returns `202`, and the
rejection only appears in Brevo's own logs. Nobody debugging "I never got the
code" would find this from our logs alone.

**Provider:** Brevo, free plan (300/day) · account `app@acmefoods.example`
**Relay:** `smtp-relay.brevo.com:587`, login `<login>@smtp-brevo.com`

## Decisions

### D1 · Ship without a verified sender domain, for now
- **Decision:** proceed with the API deployment while mail is undeliverable.
- **Why it is survivable:** airlock is not in front of clients yet. The only
  mail it sends is staff sign-in codes and staff invitations, and D2 gives
  staff a way in that needs no mail at all.
- **What it actually breaks:** every email the product sends. Sign-in by code
  and staff invitations both fail silently from the caller's point of view.
- **Status:** ⏳ Temporary — exit condition is D3

### D2 · A password bootstrap is the way into a deployed environment
- **Problem:** every route in needs a mailbox. Signing in sends a code, and
  setting a password sits behind the session guard — so a deployed environment
  with unverified mail has **no way in at all**. That is a deadlock, not an
  inconvenience.
- **Also found:** the seed sets `passwordSetAt` without ever writing a
  `passwordHash`, so `sam@acmefoods.example` reports `hasPassword: true` while
  password sign-in cannot work. No seeded account could sign in by password.
- **Decision:** `apps/api/prisma/bootstrap-admin.ts`, run as
  `pnpm admin:bootstrap` with `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the
  environment. It upserts one active Administrator with all six permissions and
  a real scrypt hash, using the app's own `hashPassword` so the format cannot
  drift, and the app's own `passwordSchema` so a password set here is one the
  admin panel will also accept.
- **Deliberately a script, not a seed step:** the seed is development data;
  this writes a real credential and is run once, on purpose, against whichever
  database `DATABASE_URL` names.
- **Idempotent:** re-running resets the password on the same account rather
  than creating a second one, which is also how a lost password is recovered.
- **Status:** ✅ Agreed

### D3 · Verify the domain before anyone outside engineering uses this
- **Decision:** SPF and DKIM records for `acmefoods.example` must be published
  and verified in Brevo before Acme staff are given accounts.
- **Why it blocks go-live rather than deployment:** staff cannot be onboarded
  without invitation emails, and cannot recover an account without a sign-in
  code. The password bootstrap is a door for engineering, not an onboarding
  mechanism for three people who will each need one.
- **Note:** this is DNS work on a domain engineering may not control, and
  verification is not instant. Start it before it is on the critical path.
- **Status:** ❓ Needs owner

### D4 · `ADMIN_URL` must be the deployed URL, not localhost
- **Finding:** invitation emails embed `ADMIN_URL`. It currently reads
  `http://localhost:3000`, so an invitation sent from a deployed API would
  carry a dead link even once D3 is done.
- **Decision:** set it in the API container app's configuration alongside
  `AUTH_SECRET`, `SMTP_URL` and `DATABASE_URL`.
- **Status:** ✅ Agreed — to be applied in the deployment

## Open questions

- Who owns DNS for `acmefoods.example`, and what is the lead time on an SPF and
  DKIM change?
- Does `no-reply@acmefoods.example` need to exist as a mailbox, or is a verified
  domain with a non-routable sender acceptable to Acme?

## Next steps

- Deploy the API with the password bootstrap as the way in (D2).
- Raise D3 with whoever administers `acmefoods.example` DNS.
- Fix the seed's `passwordSetAt` without `passwordHash` inconsistency, which is
  a correctness bug independent of any of this.
