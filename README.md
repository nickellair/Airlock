<h1 align="center">airlock</h1>

<p align="center">
  <b>A local-first procurement platform that proves what local models can do behind the wall.</b><br>
  A complete ordering app that runs with <b>no internet connection</b>, used to measure whether <b>local models</b> can be trusted inside real software.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Phase%200%3A%20reset%20and%20reseed-orange?style=for-the-badge" alt="Status: phase 0">
  <img src="https://img.shields.io/badge/Air--gapped-no%20cloud%20required-2E7D32?style=for-the-badge" alt="Air-gapped: no cloud required">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="License: MIT"></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Node.js-24-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 24">
  <img src="https://img.shields.io/badge/pnpm-12-F69220?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm 12">
  <img src="https://img.shields.io/badge/Turborepo-2-EF4444?style=for-the-badge&logo=turborepo&logoColor=white" alt="Turborepo 2">
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 16">
  <img src="https://img.shields.io/badge/NestJS-12-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" alt="NestJS 12">
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58">
  <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL 18">
  <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma 7">
</p>

---

## The problem

A great deal of valuable data never reaches the cloud. Defence contractors, banks,
hospitals and power plants keep it on networks with no route out, so they cannot send it to
a hosted model. For them the question is not which AI service to buy. It is whether a model
running on their own hardware, inside their own building, can be trusted to do real work.

That question is hard to answer today:

- **Benchmarks run on toy tasks.** They say little about a model working inside software
  that has permissions, money and more than one tenant.
- **"Runs locally" is usually a claim, not a test.** Software that works on a laptop often
  still reaches out for a package, a push service or a model endpoint.
- **A security reviewer needs evidence.** What the model was asked, what it could reach,
  and what stopped it when it went wrong.

## What airlock is

airlock is a working procurement platform and a model lab on one codebase. The lab leads;
the platform is the workload that makes its measurements mean something.

**A procurement platform.** Organisations order from a catalogue approved for them, at
prices fixed for them, through a mobile app. Staff work those orders in a web panel through
a fixed lifecycle, with permissions and an audit trail. It is invite-only, has no public
catalogue, and keeps every client's data private from every other client. Postgres, the
API, the web panel, the mobile app and the model all run on one machine or one network.

**A model lab.** The platform's assistant, imports and search are the kinds of work
business software now asks of language models. The lab measures what **local models** can
do on them, repeatably and comparably, under the same rules the platform enforces for
people.

## How it answers the problem

| The need | What airlock provides | Status |
| -------- | --------------------- | ------ |
| Models that run on your own hardware | A model port with swappable adapters, so the same app runs on a scripted, cloud or local model | Scripted and Azure OpenAI adapters exist. The local adapter is next |
| Proof that nothing leaves | An unplug test: the full stack and its end-to-end suite pass with outbound network blocked | Planned |
| Honest measurement | A harness that records model, quantisation, runtime, agent pattern and prompt for every run, with an optional hosted model as the baseline | An evaluation of the assistant exists. The harness is planned |
| Guarantees that do not depend on the model | Rules held in code: every lookup is scoped to the signed-in client, and a sentence from the model that states a figure is repaired or discarded | Built and tested |
| Evidence for a security review | A record of every model call, red-team results and an offline delivery kit | Planned |

The last built row is the point of the design. A weaker local model can be swapped in
safely because the rules that matter never rested on the model behaving.

## What the lab measures

- **Tool calling and multi-step agents:** the assistant answers questions and builds orders
  using eight tools, in a loop.
- **Grounded answers:** every price, total, status and reference is on a card filled by the
  platform, never written by the model.
- **Tenant isolation:** the tests prove a model cannot reach another client's data,
  whatever it is asked.
- **Structured extraction:** spreadsheet imports with messy headers, packings and prices.
- **Search and retrieval:** catalogue search across the app, the assistant and the panel.

Planned next: turning a free-text request into a structured order, search that understands
intent, questions about documents answered with quoted sources, and fine-tuning a small
model entirely offline.

## The reference machine

Every result in this repository comes from one deliberately modest laptop:

| | |
| --- | --- |
| **Machine** | MacBook Air, Apple M1 |
| **Memory** | 8 GB, shared between macOS, Postgres, the API and the model |
| **Runtimes in scope** | Ollama, llama.cpp and MLX |

That sets what to expect:

- **Small models only.** Roughly 1B to 3B parameters at 4-bit quantisation is the expected
  working range, to be confirmed by measurement. Larger models are not tested locally.
- **One model in memory at a time.** A chat model and an embedding model do not share the
  machine.
- **Fine-tuning targets the smallest model that clears the task,** not the largest that fits.
- **Every run reports memory use and tokens per second,** so a result can be read against
  the hardware that produced it.

The limit is the point. If the cheapest laptop can do useful work with the rules held in
code, the answer for better hardware is only easier. To show what a bigger machine or a
hosted model would add, the harness will support an optional hosted baseline: a larger
model from the same family first, and a frontier model for anyone who wants to see how much
is given up by staying inside the wall. It is off by default, and nothing in the platform
depends on it.

## How it works

```mermaid
flowchart LR
  Mobile["Customer app<br/>Expo, Android and iOS"] -->|HTTPS| API
  Admin["Admin panel<br/>Next.js, server-rendered"] -->|server to server only| API
  API["API<br/>NestJS, owns every rule"] --> DB[("PostgreSQL")]
  API --> Model["Model port<br/>scripted · Azure OpenAI · local (next)"]
  API --> Mail["Mail port<br/>log · SMTP"]
  Contracts["packages/contracts<br/>shared zod schemas and rules"] -.-> Mobile
  Contracts -.-> Admin
  Contracts -.-> API
```

- **One API owns the database and every business rule.** The admin panel never calls it
  from a browser, so the API needs no public address.
- **Shared contracts.** The order lifecycle, roles, permissions and money rules are defined
  once in `packages/contracts` and imported by all three apps, so both ends of every
  request agree.
- **Ports with swappable adapters** for anything a deployment decides: the model, mail,
  photo storage and push notifications. With nothing configured, everything runs locally:
  a scripted model, mail to the log, photos on disk.
- **Money is integer fils.** Orders freeze each item's name, packing and price when placed,
  so a later price change never alters a past order.

### Domain packs

The core is fixed and knows nothing about any one business: organisations, an approved
catalogue, orders, approvals and an audit trail. A **domain pack** supplies the vocabulary,
the data, the assistant's tools and prompt, and the test cases for one kind of
procurement. The first pack is **food distribution** for **Acme Foods**, a fictitious
distributor, and its vocabulary is still spread through the code. Lifting it out into a
pack and adding a second one, such as maintenance parts or hospital supplies, is the test
of whether the core really is domain-agnostic.

**No real person, company or customer record belongs anywhere in this repository.**
Clients, people, addresses and prices are always generated.

## Roadmap

| Phase | What | Status |
| ----- | ---- | ------ |
| 0 | Reset the documentation for this direction, and run cleanly on generated data | **In progress** |
| 1 | Unplug test: the full stack and the e2e suite pass with outbound network blocked | Not started |
| 2 | Local model adapter and the test harness: tasks by pack, model, quantisation, runtime and agent pattern | Not started |
| 3 | New model tasks: request extraction, hybrid search, document questions | Not started |
| 4 | Fine-tuning a small model offline, compared with prompted and cloud results | Not started |
| 5 | An MCP server over the assistant's tools, and a second domain pack | Not started |
| 6 | Offline delivery kit and accreditation evidence | Not started |

## Getting started

You need Node and pnpm at the versions in `codebase/.tool-versions` (asdf manages both) and
Docker for Postgres and Mailpit. The full guide, with troubleshooting, is
[Engineering › Development](wiki/engineering/development/readme.md).

```bash
cd codebase
cp .env.example .env
pnpm bootstrap     # install, start Postgres and Mailpit, migrate, seed, build
pnpm dev           # admin on :3000, API on :3001
pnpm dev:mobile    # the customer app, through Expo
pnpm check         # lint, typecheck, test and build, exactly as CI runs them
```

> **Seeding does not work yet.** The seed fixtures and their generator were removed with
> the original data, and replacing them with a domain-pack-driven generator is
> phase 0. Until it lands, `pnpm bootstrap` stops at the seed step and the e2e suites that
> read fixtures cannot run.

Sign-in uses an emailed one-time code; read codes in Mailpit at <http://localhost:8025>.
Create a staff account with
`ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm --filter api admin:bootstrap`.

## Repository layout

| Path | What it is |
| ---- | ---------- |
| [`codebase/`](codebase/) | The pnpm and Turborepo monorepo: `apps/api`, `apps/admin`, `apps/mobile`, `packages/contracts` |
| [`wiki/`](wiki/) | What the platform does and why: product pages, the model lab, engineering notes, the decision log |
| [`infra/`](infra/) | Bicep templates and infrastructure decisions for Azure, one optional deployment target |
| `azure-pipelines.yml` | CI for that target |

## Documentation

> These pages describe the platform as a food distribution ordering app, the framing before
> this one. They are being rewritten in phase 0. The behaviour they describe is still what
> the code does.

- [Product overview](wiki/product/01-overview.md): the golden rules and what the platform is not
- [Core concepts](wiki/product/02-core-concepts.md): clients, ranges, prices, orders, roles, sign-in
- [AI assistant](wiki/product/05-ai-assistant.md): what it does and the rules it cannot break
- [Model lab](wiki/model-lab/readme.md): what the lab tests and what exists today
- [Engineering](wiki/engineering/readme.md): how the codebase is built, and why
- [Decision log](wiki/decision-log/): why the platform works the way it does

## Licence

[MIT](LICENSE).

---

<p align="center"><i>A real app, local models, no way out, honest measurements.</i></p>
