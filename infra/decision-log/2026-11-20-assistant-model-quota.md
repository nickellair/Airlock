# The subscription can deploy gpt-5-mini and nothing else, so the assistant starts on it

**Date:** 20 Nov 2026 · **With:** internal (engineering) · **Channel:** internal

## Summary

[The assistant model entry](2026-11-15-assistant-model.md) named two candidate
models and left open whether this subscription could deploy either. That is
now answered from the subscription itself, with read-only commands. It can
deploy `gpt-5-mini`. It cannot deploy `gpt-5.6-luna`. Nothing has been deployed
yet.

## What was found

| Check | Result |
|---|---|
| `Microsoft.CognitiveServices` resource provider | Was not registered, so no quota was visible in any region. Registered on 20 Nov |
| Global Standard quota for `gpt-5-mini`, UAE North | 500 (thousand tokens a minute), none used |
| Global Standard quota for `gpt-5.6-luna`, UAE North | 0 |
| Global Standard quota for `gpt-5` and `gpt-5-nano`, UAE North | 0 |
| `gpt-5-mini` offered in UAE North | Yes, version `2025-08-07`, with `GlobalStandard` among its SKUs |

The quota list also shows small allowances for a number of non-OpenAI models.
None was considered. The adapter is written for the OpenAI Responses API with
strict function schemas, and whether those models support it was not checked.

## Decisions

### D1 · The assistant is deployed on gpt-5-mini alone
- **Decision:** `assistantModels` in `dev.bicepparam` lists `gpt-5-mini`,
  version `2025-08-07`, capacity 50. `assistantDeployment` is left empty, so
  the API calls the only deployment there is.
- **Why:** it is the one model with quota. This is what Microsoft's quota
  tiers give a Free tier subscription, and
  [the Free Trial entry](2026-10-21-free-trial-subscription-constraints.md)
  records that this is one.
- **Capacity is a guess.** 50 is a tenth of the quota. What a turn costs in
  tokens has not been measured. The evaluation's report shows how often the
  model was unavailable, which is where a rate limit would appear.
- **Status:** ✅ Agreed

### D2 · The comparison with gpt-5.6-luna waits for Pay-As-You-Go
- **Decision:** D4 of the 15 Nov entry stands as the method. The second
  candidate is added, and the evaluation run against both, once the
  subscription is converted, which the Free Trial entry already requires
  before go-live.
- **Until then:** the evaluation is still run, against `gpt-5-mini` only. It
  no longer chooses between two models. It answers whether this one calls the
  right lookups reliably enough to put in front of clients.
- **Status:** ⏳ Deferred

## Open questions
- Whether quota for `gpt-5.6-luna` appears on conversion, or has to be
  requested. Check with the same command after converting:
  `az cognitiveservices usage list --location uaenorth --query "[?contains(name.value, 'gpt-5.6')]"`.
- Everything the 15 Nov entry lists as unverified is still unverified: the
  role's cover of the Responses API, the role ids, and the ingress timeout.

## Next steps
- [ ] Deploy the infrastructure as Owner, with `gpt-5-mini` in the parameters
- [ ] Confirm the first call from the API container succeeds
- [ ] Run the evaluation against `gpt-5-mini`
- [ ] After Pay-As-You-Go: add `gpt-5.6-luna`, evaluate both, choose
