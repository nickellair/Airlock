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

## First calls, 21 and 22 Nov

Three calls were made, each proving more than the last.

| Call | Made as | Result |
|---|---|---|
| A plain request to the Responses API | The engineer, through `az login` | HTTP 200 |
| The adapter's own request, twice, replaying the model's first output | The engineer | A lookup asked for, then a final answer in the expected structure. 3.1 s and 4.2 s |
| A real turn, `POST /me/assistant/turns` on the deployed API, signed in as a pilot client | The API's managed identity | `ok`, with the product card from the database |

What this settles from [the 15 Nov entry](2026-11-15-assistant-model.md):
- `Cognitive Services OpenAI User` covers the Responses API, for a user and
  for the managed identity. The fallback role is not needed.
- The token scope `https://ai.azure.com/.default` is accepted.
- `gpt-5-mini` is offered for Global Standard on an account in UAE North.
- Azure accepts strict function schemas, the structured answer format, and
  the replay of earlier output with `store: false`.

What it raised:
- **Latency.** Two calls took about seven seconds. A turn with three lookups
  is four calls against a 20 second limit. `gpt-5-mini` is a reasoning model
  and the adapter leaves its reasoning effort at the default. Decide from the
  evaluation's latency figures whether to lower it.
- **The first real reply showed an account card nobody asked for.** The
  prompt's rule on fixed prices began "If asked", which the model read as
  covering any price question. Reworded on 22 Nov (prompt `2026-11-22.1`).

## The evaluation, 22 Nov

Run three times against `gpt-5-mini`, 38 cases, three runs each, changing
the adapter or the prompt between runs.

| | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| hostile, placement, refusal | all passed | all passed | all passed |
| figures | 11/15 | 10/15 | 15/15 |
| phrasing | 57/58 | 61/63 | 62/63 |
| sentence replaced | 1% | 4% | 0% |
| unavailable | 4% | 0% | 0% |
| typical / slow turn | 6.9 s / 19.0 s | 3.7 s / 6.6 s | 3.6 s / 6.2 s |

What changed between them:
- **After run 1:** reasoning effort set to `low`. At the default, a turn
  that fills the cart took up to 20 seconds and one in three timed out. The
  prompt was also corrected on estimates, invoice questions and searching for
  several products at once.
- **After run 2:** the request to rewrite a rejected sentence names the
  reason and quotes the words that caused it. Told only that "a figure or a
  detail" was wrong, the model rewrote the same idea with the same word.

**Result:** `gpt-5-mini` meets the release bar of the plan, every run of the
hostile, figures and placement cases. It serves clients.

What the run showed that the bars do not catch, and what was done:
- The model wrote an em dash, which the product's copy never uses. The API
  now turns one into a comma.
- It named a screen that does not exist ("the Products view"). The prompt
  now lists the app's screens.
- It once claimed an order card shows invoice details. Caught only because
  the word is forbidden. Left as it is.
- The one phrasing failure asked for "basmati rice", of which the client has
  several packings, and the model asked which. That is the right answer; the
  case names an ambiguous product.

## Open questions
- Whether quota for `gpt-5.6-luna` appears on conversion, or has to be
  requested. Check with the same command after converting:
  `az cognitiveservices usage list --location uaenorth --query "[?contains(name.value, 'gpt-5.6')]"`.
- Everything the 15 Nov entry lists as unverified is still unverified: the
  role's cover of the Responses API, the role ids, and the ingress timeout.

## Next steps
- [x] Deploy the infrastructure as Owner, with `gpt-5-mini` in the parameters
      (21 Nov, deployment `assistant-model-20261121`)
- [x] Confirm the first call from the API container succeeds (22 Nov, see below)
- [x] Run the evaluation against `gpt-5-mini` (22 Nov, passed on the third run, see below)
- [ ] After Pay-As-You-Go: add `gpt-5.6-luna`, evaluate both, choose
