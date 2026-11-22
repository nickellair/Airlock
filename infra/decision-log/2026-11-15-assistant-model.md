# A model for the Acme Assistant, on Azure, that the template can leave out

**Date:** 15 Nov 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

The Acme Assistant needs a language model, and
[the assistant scope entry](../../wiki/decision-log/2026-11-13-assistant-scope.md)
settled that it is one hosted on Azure. This adds an Azure AI account, one
deployment per candidate model and the role that lets the API call them, all
behind a parameter that defaults to "none".

Nothing has been deployed. The template compiles with the assistant off and
with it on. No request has yet been made to a deployed model, so everything
below about how Azure behaves comes from Microsoft's documentation and not
from this environment.

## Decisions

### D1 · The AI resources exist only when a model is named
- **Decision:** `assistantModels` defaults to an empty list. Empty, the
  template creates no AI account, no deployment and no role assignment, and
  the API is given no endpoint.
- **Why:** a model deployment fails outright on a subscription with no quota
  for that model. [The Free Trial entry](2026-10-21-free-trial-subscription-constraints.md)
  records that this subscription is a Free Trial, and Microsoft's quota tiers
  give the Free tier Global Standard quota for `gpt-5-mini` and little else.
  An unconditional deployment would fail every run of this template, taking
  the database and the API with it, over a feature that is not live.
- **What the API does without one:** the assistant answers "unavailable" and
  points to the Contact screen. Every other route is unaffected. The model
  endpoint is deliberately not one of the settings production refuses to
  start without.
- **Status:** ✅ Agreed

### D2 · Keyless, with keys switched off
- **Decision:** the API calls the model with its managed identity, the same
  identity that writes photos. `disableLocalAuth: true` on the account, so no
  key exists to hold, rotate or leak.
- **Role:** `Cognitive Services OpenAI User`
  (`00000000-0000-0000-0000-000000000000`), scoped to the account. It can call
  a deployed model and cannot list keys, create deployments or change the
  account.
- **A trap worth recording:** Microsoft's sample writes
  `disableLocalAuth: allowKeys`, which reads the wrong way round and leaves
  keys enabled. The template uses the literal `true`.
- **Verified on 22 Nov**, see [the quota entry](2026-11-20-assistant-model-quota.md):
  this role works for the Responses API. What follows is kept as the record
  of what was unknown at the time.
- **Not verified:** three Microsoft pages name three different roles for
  this. This one is the narrowest whose definition covers the Responses API.
  If the first call from the container is refused with a 401 that names the
  operation, the fallback is `Cognitive Services User`
  (`00000000-0000-0000-0000-000000000000`). Role assignments can take five
  minutes to take effect, so wait before concluding.
- **Status:** ✅ Agreed, to confirm at first deployment

### D3 · This is the fourth role assignment, so a human still deploys it
- **Decision:** unchanged from every earlier entry. `apiCanCallModel` is a
  role assignment, Contributor cannot create one, and so infrastructure is
  deployed by a human with Owner and not by the pipeline.
- **Status:** ⛔ Forced

### D4 · Two candidate models, deployed side by side, chosen by evaluation
- **Decision:** `assistantModels` is a list. The first candidate is
  `gpt-5.6-luna` and the fallback is `gpt-5-mini`. Both are deployed, the
  evaluation (`pnpm --filter api assistant:eval`) is run against
  each, and `assistantDeployment` names the one the API calls.
- **Why two:** nothing published ranks them on calling tools reliably, which
  is the one thing this assistant needs from a model. `gpt-5.6-luna` is
  cheaper and retires later. `gpt-5-mini` is the one a Free tier subscription
  can deploy at all.
- **Not candidates:** `gpt-4o-mini`, `gpt-4.1-mini` and `gpt-4.1-nano`. All
  three are closed to new customers and retire on 14 Apr 2027.
- **Versions are pinned**, with `versionUpgradeOption: 'NoAutoUpgrade'`. A
  model that changes underneath the assistant changes what it says to
  clients. That should be a decision somebody made, after running the
  evaluation again.
- **Status:** ✅ Agreed as the method. Which model is not decided until the evaluation has been run.
  Narrowed on 20 Nov: only `gpt-5-mini` can be deployed for now. See
  [the quota entry](2026-11-20-assistant-model-quota.md).

### D5 · Global Standard deployments, in UAE North
- **Decision:** the account sits in `uaenorth` with everything else, and each
  deployment uses the `GlobalStandard` SKU.
- **What that means for data:** a request may be *processed* in any Azure
  region. Data at rest stays in the account's geography. Prompts are not used
  for training and are not shared with the model's maker. The assistant scope
  entry accepted processing outside the UAE.
- **Not verified:** that both candidates are offered for Global Standard on
  an account in UAE North on the day. Microsoft's region tables list them. If
  the deployment is refused for the region, the account needs a location
  parameter of its own, which this template does not have yet.
- **Status:** ✅ Agreed, to confirm at first deployment

### D6 · An engineer can be given access to run the evaluation
- **Decision:** `assistantEvaluatorPrincipalId`, when set, gives one named
  person the same role as the API.
- **Why it is needed:** keys are off, and Owner on a subscription carries no
  data access. Without this, the only thing that can call the model is the
  deployed API, and the evaluation is run from a developer's machine through
  `az login`.
- **It must be a person.** The assignment is written with
  `principalType: 'User'`, so the object id of a group or a service principal
  fails the deployment.
- **Clearing the parameter does not take the access away.** Deployments are
  incremental: a resource that is no longer in the template is left where it
  is. Emptying `assistantEvaluatorPrincipalId` only stops the template
  managing the assignment. Removing it is a separate, explicit step, run by
  an Owner:
  `az role assignment delete --assignee <object id> --role "Cognitive Services OpenAI User" --scope <AI account resource id>`,
  then check the account's Access control page shows only the API's identity.
- **The same holds for the assistant as a whole.** Emptying `assistantModels`
  leaves the AI account, its deployments and the API's role in place. Turning
  the assistant off for good means deleting those by hand.
- **Status:** ⏳ Temporary. Remove the assignment once a model has been chosen.

### D7 · What a failed call looks like, and who is told
- **Decision:** the API sorts a failed call to the model into two kinds.
  - **Briefly unavailable:** a timeout, a lost connection, a 408, 409, 429 or
    any 5xx. The client is told the assistant is unavailable, the turn does
    not count against their day, and the API logs a warning.
  - **A fault to fix:** any other 4xx, such as a 401, a 403, or a 404 for a
    deployment name that does not exist, and a managed identity that cannot
    get a token. The client is told the same thing, and the API logs an
    **error**, which the existing alert on error-level logs picks up.
- **Why:** before this, every failure was recorded as "unavailable" and logged
  as information, so a wrong deployment name or a missing role would have
  failed every turn without anyone being told.
- **Expect one after a first deployment.** A role assignment can take a few
  minutes to take effect after it is created. `dependsOn` orders creation, not
  that. A 401 or 403 in the first minutes raises the alert and then stops.
- **What is logged:** the SDK's error class, the status, Azure's error code
  and its request id. Never the error's message, which can quote the request.
- **Status:** ✅ Agreed

## Open questions
- Whether `Cognitive Services OpenAI User` covers the Responses API on this
  account kind. Not looked up. The read-only check is
  `az role definition list --name "Cognitive Services OpenAI User" --query "[0].permissions[0].dataActions"`.
  The role ids in the template were also written from memory and should be
  confirmed against that output.
- Which quota tier this subscription is in, and whether converting it to
  Pay-As-You-Go changes that. Check before naming a model.
- Whether the Container Apps ingress allows a request to run for the 20
  seconds a turn may take. The template sets no timeout and the default was
  not checked.
- The API version for the AI resources is `2025-06-01`. Newer ones exist. It
  compiles and was chosen for being known to the installed Bicep CLI.

## Next steps
- [ ] Check the subscription's model quota
- [ ] Fill in `assistantModels` in `dev.bicepparam` and deploy as Owner
- [ ] Confirm the first call from the API container succeeds (D2, D5)
- [ ] Run the evaluation against both models and set `assistantDeployment` (D4)
- [ ] Clear `assistantEvaluatorPrincipalId` and delete the evaluator's role
      assignment by hand (D6)
