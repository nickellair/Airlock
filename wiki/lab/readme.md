# The lab

The lab measures what local models can be trusted to do inside a working procurement
platform, where the rules that matter are enforced in code whatever the model does.

A benchmark built on toy tasks says little about a model working inside software with
permissions, money and more than one tenant. Here every task runs against the same rules
the platform enforces for people.

## Behaviour and guarantees are different things

- **Guarantees are held in code.** Every lookup the assistant makes is scoped to the
  signed-in client. Every figure, reference, status and name a client sees is on a card
  filled by the platform, and a sentence from the model that states one is repaired or
  discarded. The database test suites prove these without a model.
- **Behaviour is what the lab scores.** How often a model picks the right lookups, how
  often its sentence had to be repaired, how fast it answers.

This split is what makes a small local model safe to try. A weaker model behaves worse; it
cannot break a guarantee.

## What exists today

- **A model port.** The assistant talks to a model through one interface,
  `codebase/apps/api/src/assistant/model/assistant-model.ts`. Two adapters exist: a scripted
  model, the default and what every test runs against, and Azure OpenAI, an optional
  hosted adapter. There is no local runtime adapter yet.
- **An evaluation of the assistant.** `pnpm --filter api assistant:eval` puts the cases in
  `codebase/apps/api/test/assistant-eval.cases.ts` to a configured model three times each.
  It reports pass rates by group (`hostile`, `figures`, `placement`, `phrasing`,
  `refusal`), how often a sentence was repaired or replaced, and latency. Expectations are
  about what happened, such as which lookups ran and which cards came back, never about
  wording.

## Tasks

| Task | Where it lives | Status |
| ---- | -------------- | ------ |
| Tool calling and multi-step agents | The assistant: eight tools, run in a loop until a final answer | Built, evaluated against a hosted model only |
| Grounded answers | `final-answer.ts` in the assistant | Built |
| Tenant isolation | Scoped lookups, proven by the database suites | Built |
| Structured extraction | Spreadsheet imports in `codebase/apps/api/src/imports/` | Built, with rules and no model |
| Search and retrieval | Catalogue search by name, code and brand | Built, keyword only |
| Request extraction: free text to a draft order | | Planned |
| Hybrid search | | Planned |
| Document questions with quoted sources | | Planned |
| Offline fine-tuning of a small model | | Planned |

## The reference machine

Every result comes from a MacBook Air M1 with 8 GB of memory, shared between macOS,
Postgres, the API and the model. The expected range is models of roughly 1B to 3B
parameters at 4-bit, on Ollama, llama.cpp or MLX, one model in memory at a time. These are
expectations until measured.

## What a run will record

So that a result can be repeated and compared:

- the domain pack and the task
- the model, its hash and its quantisation
- the runtime
- the agent pattern
- the prompt version
- memory use and tokens per second
- whether the run was local or hosted
- results per case and per group

## Results

None yet. The first are owed by phase 2 of the [roadmap](../../README.md#roadmap).

The reasons behind this page are in the
[decision log](../decision-log/2026-12-29-air-gapped-procurement.md).
