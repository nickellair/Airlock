# Free Trial subscription constraints

**Date:** 21 Oct 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

The Azure subscription airlock deploys into is a **Free Trial**
(`quotaId: FreeTrial_2014-09-01`, `spendingLimit: On`). This is not a
configuration we chose and cannot be worked around with roles or templates: it
is a subscription class that Microsoft restricts. It has already forced one
change to the pipeline and sets a hard deadline on everything provisioned so
far.

Recorded here because the restriction is invisible in the Bicep and in the
portal — it only appears as a runtime refusal, and the error messages point at
the wrong cause.

**Subscription:** `Azure subscription 1` · `00000000-0000-0000-0000-000000000000`
**Tenant:** acmefoods · `00000000-0000-0000-0000-000000000000`

## Decisions

### D1 · ACR Tasks is blocked; the agent builds the image
- **What happened:** `az acr build` failed with
  `(TasksOperationsNotAllowed) ACR Tasks requests for the registry airlockdev
  and 00000000-… are not permitted.`
- **Not a permissions problem.** The service principal authenticated, selected
  the subscription, packed and uploaded 5.5 MiB of source, and *then* was
  refused. The error names the registry and the subscription, never an identity
  or an action. An RBAC denial returns `AuthorizationFailed` with a principal
  ID and fails before the upload. Adding AcrPush, Contributor or Owner changes
  nothing — the request never reaches an authorization check.
- **Why:** ACR Tasks is free build compute, which on trial subscriptions
  attracts crypto-mining. Microsoft restricts it by subscription class. The
  same abuse pattern is why new Azure DevOps organisations no longer receive
  the hosted-parallelism grant automatically.
- **Decision:** the pipeline builds with `docker build` on the hosted agent and
  pushes with `docker push`, authenticating through `az acr login` with the
  service connection's Entra token. The registry still has no admin user and
  no password.
- **Cost, stated plainly:** the build now consumes hosted agent minutes against
  the 1,800/month free grant instead of running on Microsoft's build fleet, and
  layers are pushed from the agent to UAE North rather than built next to the
  registry. Hosted agents are ephemeral, so there is no layer cache between
  runs — budget 5–10 minutes per build.
- **Affects:** `azure-pipelines.yml`, Image stage (commit `3bf9b80`)
- **Status:** ⏳ Temporary — revert to `az acr build` once D3 is done

### D2 · No role or template change can fix D1
- **Decision:** do not grant broader RBAC in an attempt to unblock ACR Tasks.
- **Why:** recorded explicitly because the error reads like a permissions
  failure and the obvious reaction is to escalate the service connection to
  Owner. That would widen the blast radius for no benefit. The service
  connection holds **Contributor on `rg-airlock-dev`** and that is
  sufficient — `AcrPush`'s permissions (`registries/pull/read`,
  `registries/push/write`) sit under `actions`, not `dataActions`, and
  Contributor holds `actions: ["*"]`, so registry push and pull are already
  covered.
- **Status:** ❌ Not doing

### D3 · Convert to Pay-As-You-Go before go-live
- **Decision:** the subscription must be converted before Acme staff depend on
  this environment.
- **Why:** `spendingLimit: On` means that when the credit or the 30-day window
  is exhausted, Azure **disables the subscription and deprovisions what is
  running**. Everything provisioned — registry, Log Analytics, Container Apps
  environment, managed identity, the admin container app — stops. This is not a
  degradation; it is an outage with no warning tied to a date nobody is
  watching.
- **Also unblocked by conversion:** ACR Tasks (D1), and Azure DevOps purchases.
  Credit-based subscriptions cannot be used to buy parallel jobs, so the
  organisation is capped at its free grant until conversion.
- **How:** Portal → Subscriptions → *Azure subscription 1* → **Upgrade**.
  Requires a payment method.
- **Status:** ❓ Needs decision — a commercial call, not an engineering one

### D4 · Hosted parallelism is granted and is not a constraint
- **Finding:** `airlock-platform` holds 1 free Microsoft-hosted parallel job
  for private projects, 1,800 minutes/month, plus 1 free self-hosted slot.
- **Why recorded:** new organisations default to zero and must request the
  grant through a form that takes 2–3 business days. This one was already
  granted, so it never blocked us — but a reader hitting a permanently queued
  pipeline would otherwise suspect it first.
- **Enough for this pipeline:** the four stages run strictly in sequence and
  nothing fans out, so one concurrency slot runs a whole build.
- **Status:** ✅ Agreed

## Open questions

- Who owns the decision and the payment method for D3, and by what date? The
  trial window is the binding constraint and it is already running.
- After conversion, does the Image stage revert to `az acr build`? The original
  rationale was sound; only the platform refused it.

## Next steps

- Raise D3 with whoever owns the Azure billing relationship.
- Leave the agent-side build in place until D3 is resolved; the comment block
  in `azure-pipelines.yml` records why it is there.
