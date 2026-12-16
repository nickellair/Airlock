<h1 align="center">airlock</h1>

<p align="center">
  <b>A local-first ordering platform with a model lab built in.</b><br>
  A complete B2B ordering app that runs on your own machine, used to test what <b>local models</b> can do inside real software.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Stage%200%3A%20synthetic%20data-orange?style=for-the-badge" alt="Status: stage 0">
  <img src="https://img.shields.io/badge/Local--first-no%20cloud%20required-2E7D32?style=for-the-badge" alt="Local-first">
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

## What this is

airlock is two things built on one codebase.

**An ordering platform.** Client businesses order from a catalogue approved for them, at
prices fixed for them, through a mobile app. Staff work those orders in a web admin panel
through a fixed lifecycle, with permissions and an audit trail. It is invite-only, has no
public catalogue, and keeps every client's data private from every other client. It runs
entirely on your own machine: Postgres, an API, a web panel and a mobile app, with no
cloud service required.

**A model lab.** The app's AI assistant, imports and search are the kinds of work real
business software now asks of language models. The lab uses them to measure what
**local models** can actually do, repeatably and comparably, under the same rules the app
enforces for people.

## The aim

Most model benchmarks run on toy tasks. They say little about whether a model can be
trusted inside software that has permissions, money and more than one customer. airlock
tests models against a working app instead:

- **Tool calling and multi-step agents:** the assistant answers questions and builds orders
  using eight tools, in a loop.
- **Grounded answers:** every price, total, status and reference is on a card filled by the
  platform. A sentence from the model that states a figure is repaired or discarded.
- **Tenant isolation:** every lookup is scoped to the signed-in client in code, and the
  tests prove a model cannot reach another client's data, whatever it is asked.
- **Structured extraction:** spreadsheet imports with messy headers, packings and prices.
- **Search and retrieval:** catalogue search across the app, the assistant and the panel.

Each run is meant to record the domain pack, task, model, quantisation, runtime and agent
pattern, so results can be repeated and compared. The audience the local-first claim is
made for is organisations that cannot send data to a cloud model at all, up to fully
air-gapped ones.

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

The core is fixed; the business domain is not. A **domain pack** supplies the vocabulary,
synthetic data, the assistant's tools and prompt, and test cases for one kind of
business, on the same schema. The first and only pack today is **food distribution** for
**Acme Foods**, a fictitious distributor. A second pack, such as maintenance parts
requisitioning, is the test of whether the core really is domain-flexible.

**All data is synthetic.** No real person, company or customer record belongs anywhere in
this repository.

## Roadmap

| Stage | What | Status |
| ----- | ---- | ------ |
| 0 | Run cleanly on synthetic data from a domain-pack generator | **In progress** |
| 1 | Unplug test: the full stack and the e2e suite pass with outbound network blocked | Not started |
| 2 | Model test harness: tasks by pack, model, quantisation, runtime and agent pattern | Not started |
| 3 | Offline delivery kit | Not started |
| 4 | Accreditation evidence for air-gapped organisations | Not started |
| 5 | A second domain pack | Not started |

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
> the original data, and replacing them with a synthetic, domain-pack-driven generator is
> stage 0. Until it lands, `pnpm bootstrap` stops at the seed step and the e2e suites that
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

- [Product overview](wiki/product/01-overview.md): the golden rules and what the platform is not
- [Core concepts](wiki/product/02-core-concepts.md): clients, ranges, prices, orders, roles, sign-in
- [AI assistant](wiki/product/05-ai-assistant.md): what it does and the rules it cannot break
- [Model lab](wiki/model-lab/readme.md): what the lab tests and what exists today
- [Engineering](wiki/engineering/readme.md): how the codebase is built, and why
- [Decision log](wiki/decision-log/): why the platform works the way it does

## Licence

[MIT](LICENSE).

---

<p align="center"><i>A real app, local models, honest measurements.</i></p>
