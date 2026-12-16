# Model lab

airlock is a local-first app with a model lab. The app is a complete ordering platform
that runs on your own machine. The lab uses it to test what local models can do on tasks
that real business software asks of them, measured repeatably and compared across models.

A working app is the point. A benchmark built on toy tasks says little about whether a
model can be trusted inside software with permissions, money and more than one customer.
Here every task runs against the same rules the app enforces for people.

## The tasks the app already exercises

| Task | Where it lives today |
| ---- | -------------------- |
| **Tool calling and multi-step agents** | The AI assistant: eight tools (search and browse the range, addresses, orders, one order, account, contact details, propose a cart), run in a loop until a final answer. `codebase/apps/api/src/assistant/` |
| **Grounded answers** | Every figure, reference, status and name is on a card filled by the platform. A sentence that states one is repaired or discarded. `final-answer.ts` |
| **Tenant isolation** | Every lookup is scoped to the signed-in client in code. The tests prove the model cannot reach another client's data, whatever it is asked |
| **Structured extraction from messy input** | Spreadsheet imports: forgiving headers, messy packings and prices, one tab per client in a price sheet. `codebase/apps/api/src/imports/` |
| **Search and retrieval** | Catalogue search by name, code and brand, in the app, the assistant and the admin panel's command palette |

Not built yet: summaries and drafting, and document understanding.

## What exists today

- **A model port.** The assistant talks to a model through one interface,
  `codebase/apps/api/src/assistant/model/assistant-model.ts`. Adapters: a scripted model,
  the default and what every test runs against, and an Azure OpenAI adapter, the cloud
  baseline. There is no local runtime adapter yet.
- **An evaluation.** `pnpm --filter api assistant:eval` puts the cases in
  `codebase/apps/api/test/assistant-eval.cases.ts` to a configured model three times each,
  and reports pass rates by group (`hostile`, `figures`, `placement`, `phrasing`,
  `refusal`), how often a sentence had to be repaired or replaced, and latency.
  Expectations are about what happened (which lookups ran, which cards came back), never
  about wording.
- **A clear line between behaviour and guarantees.** The evaluation scores how well a model
  behaves inside the rules. It does not and cannot score the rules themselves (isolation, no
  figures in sentences), because code holds those whatever the model does. The database
  suites prove them without a model.

## What a run will record

Every run is to record enough to be repeated and compared:

- the **domain pack** (food distribution is the only one so far)
- the **task**
- the **model** and its **quantisation**
- the **runtime**
- the **agent pattern** (single tool loop, planner and executor, and so on)
- the results, per case and per group

## Roadmap

| Stage | What | Status |
| ----- | ---- | ------ |
| 0 | Run cleanly on synthetic data from a domain-pack generator | In progress. The fixture generators were removed with the original data; until they are rewritten, seeding and several e2e suites cannot run |
| 1 | **Unplug test:** the full stack and the e2e suite pass with outbound network blocked. This is the proof behind "local-first" | Not started |
| 2 | **Model test harness:** tasks by domain pack, model, quantisation, runtime and agent pattern, with the Azure adapter as the cloud baseline | Not started |
| 3 | Offline delivery kit | Not started |
| 4 | Accreditation evidence, for air-gapped regulated organisations | Not started |
| 5 | A second domain pack, such as maintenance parts requisitioning, to prove the core is domain-flexible | Not started |

### Known outbound dependencies

Things stage 1 has to account for:

- **Push notifications** are sent through Expo's push service. A log adapter is used
  everywhere except production, so local runs do not need it.
- **The Azure model adapter** is optional and only used when configured.
- **Mobile builds** run on EAS, Expo's cloud build service. `expo prebuild` is the way out
  if builds must happen locally.
- **Deployment** in `infra/` and `azure-pipelines.yml` targets Azure. It is one deployment
  target, not a requirement.

The decision behind this direction is
[Airlock is local-first, and its business domain is a swappable pack](../decision-log/2026-12-16-local-first-and-domain-packs.md).
