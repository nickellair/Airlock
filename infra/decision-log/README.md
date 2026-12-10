# Infrastructure Decision Log

Decisions about the Azure subscription, the Bicep templates and the deployment
pipeline. Infrastructure decisions live here rather than in
[`wiki/decision-log/`](../../wiki/decision-log/) so they sit next to the
templates they constrain — a reader opening `infra/` finds the reasoning
without knowing the wiki exists.

The wiki decision log remains the record of **what Acme asked for**. This one
records **what the platform permits**, which is a different kind of constraint:
nobody agreed to it, and it cannot be renegotiated with the client.

## How to read it

- One file per decision or constraint, named `YYYY-MM-DD-short-title.md`.
- Newest wins. If an entry here contradicts `infra/README.md`, follow the entry
  until the README is updated.
- Each entry names the resources or files it affects, so a change to a template
  can be traced back to the reason for it.

## Status

| Status | Meaning |
| ------ | ------- |
| ✅ **Agreed** | Decided. Build it this way |
| ⛔ **Forced** | Not a choice. The platform refuses the alternative |
| ⏳ **Temporary** | A workaround with a known exit condition |
| ❌ **Not doing** | Considered and rejected (kept so nobody re-proposes it) |

## Entries

| Date | Entry |
| ---- | ----- |
| 21 Oct 2026 | [Free Trial subscription constraints](2026-10-21-free-trial-subscription-constraints.md) |
| 21 Oct 2026 | [Email sender is not verified, and what that costs](2026-10-21-email-sender-not-verified.md) |
| 22 Oct 2026 | [Deploying the API: three forced choices](2026-10-22-api-deployment.md) |
| 26 Oct 2026 | [Blob Storage for product photos](2026-10-26-blob-storage.md) |
| 26 Oct 2026 | [Reseeding the deployed database stops happening over the internet](2026-10-26-seeding-the-deployed-database.md) |
| 2 Nov 2026 | [The API goes on the public internet so the customer app can reach it](2026-11-02-api-public-ingress.md) |
| 15 Nov 2026 | [A model for the Acme Assistant, on Azure, that the template can leave out](2026-11-15-assistant-model.md) |
| 20 Nov 2026 | [The subscription can deploy gpt-5-mini and nothing else, so the assistant starts on it](2026-11-20-assistant-model-quota.md) |
| 10 Dec 2026 | [The admin panel keeps one replica, because waking from zero froze it](2026-12-10-admin-keeps-one-replica.md) |
