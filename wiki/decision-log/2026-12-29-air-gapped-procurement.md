# Airlock is a local-first procurement platform for air-gapped organisations

**Date:** 29 Dec 2026

## Summary

airlock stops describing itself as an ordering app for one kind of business. It is a
procurement platform that runs with no outbound connection, and its purpose is to show,
with evidence, what local models can be trusted to do inside real software. The model lab
leads; the platform is the workload that makes its measurements credible.

## The problem

A great deal of valuable data never reaches the cloud. Organisations in defence, banking,
healthcare and energy keep it on networks with no route out, so they cannot send it to a
hosted model. For them the open question is whether a model on their own hardware can be
trusted with real work, and there is little evidence either way: benchmarks use toy tasks,
"runs locally" is rarely tested, and a security reviewer needs a record of what the model
could reach and what stopped it.

## Decisions

### D1 · The lab leads, the platform supports it
- **Decision:** airlock is framed as a proving ground for local models, built on a working
  procurement platform. Work is ordered by what it lets the lab measure or prove.
- **Why:** what an air-gapped organisation lacks is on-premises models, the tooling to
  deploy them and the evidence to accredit them. An application is how those are proven,
  not the thing that is missing.
- **Status:** Agreed

### D2 · Procurement, not commerce
- **Decision:** the platform is described as procurement or requisitioning: organisations
  order from a catalogue approved for them, with approvals and an audit trail.
- **Why:** that is what the audience runs. It does not run storefronts. Self-hostable shop
  platforms already exist, and running on-premises does not set airlock apart from them.
- **Status:** Agreed

### D3 · A data-agnostic core with concrete domain packs
- **Decision:** the core knows nothing about any one business. A domain pack supplies the
  vocabulary, the data, the assistant's tools and prompt, and the test cases. Food
  distribution is the first pack. Maintenance parts is the second.
- **Why two:** evaluation cases, training data and prompts are always about some domain, so
  a platform with no pack has nothing to measure. A second pack is the test of whether the
  seam between core and pack holds.
- **Not doing:** a generic entity engine. A pack configures the core; it does not redefine
  it.
- **Cost accepted:** the food pack's vocabulary is spread through the code today. Lifting
  it out is a large change and is scheduled after the lab produces its first results.
- **Status:** Agreed

### D4 · Product data may come from open datasets; everything else is generated
- **Decision:** products may be taken from an open dataset, with every brand replaced by an
  invented one. USDA FoodData Central is the source for the food pack. Clients, people,
  addresses, prices and order history are always generated, from a fixed random seed.
- **Why:** realistic product names and descriptions make search and extraction tasks
  meaningful. Replacing brands keeps one simple rule: no real person, company or customer
  record anywhere in the repository.
- **Why that dataset:** it is in the public domain, so it carries no licence conditions.
- **Status:** Agreed
- **Refined by** [30 Dec 2026 D1](2026-12-30-generated-data.md): branded rows are dropped, not rebranded.

### D5 · Local-first is a property of the running system
- **Decision:** the running system makes no outbound connection: database, API, admin
  panel, mobile app and model. An unplug test, the full stack and its end-to-end suite
  passing with outbound network blocked, is the proof.
- **What it does not cover:** building. Package installs, image pulls and cloud mobile
  builds need a network and do not break the claim. Each outbound dependency is recorded as
  build time or run time, and only run-time ones can fail the test.
- **Consequence:** a local mobile build script belongs with the offline delivery kit, for
  organisations that will not send source to a build service or install from an app store.
  The cloud build path stays supported.
- **Status:** Agreed

### D6 · The reference machine is a MacBook Air M1 with 8 GB
- **Decision:** every published result comes from that machine. Models of roughly 1B to 3B
  parameters at 4-bit are the expected range, on Ollama, llama.cpp or MLX, with one model in
  memory at a time. Fine-tuning targets the smallest model that clears the task. Every run
  reports memory use and tokens per second.
- **Why:** it is the hardware available, and it makes a sharper question. If the cheapest
  laptop can do useful work with the rules held in code, better hardware only makes it
  easier.
- **Cost accepted:** larger models are not tested locally, and some results may need a
  hosted run, which is labelled as such.
- **Status:** Agreed

### D7 · A hosted baseline is optional and off by default
- **Decision:** the harness can compare local results against a hosted model through an
  OpenAI-compatible endpoint, with OpenRouter as the intended route. The first comparison
  is a larger model from the same family as the local one. A frontier model is a separate
  opt-in, for anyone who wants to see how much is given up by staying local.
  Configuration restricts hosted use to a list of recommended model families.
- **Why that order:** the larger sibling isolates the effect of size, which is the finding
  the reference machine can support.
- **Rules:** nothing in the platform depends on it, the unplug test runs with it off, and a
  hosted run is labelled as hosted in its record.
- **Status:** Agreed, not built

### D8 · Existing cloud adapters stay; no new ones until local-first is done
- **Decision:** the Azure OpenAI model adapter and the Azure Blob photo adapter remain as
  optional adapters. Which provider to connect is the operator's choice, and more adapters
  will follow. None is added, extended or removed until the unplug test passes and the
  harness has produced its first local results.
- **Status:** Agreed

### D9 · The Azure deployment is removed
- **Decision:** the Bicep templates, their decision log and the Azure pipeline are deleted.
- **Why:** a cloud deployment target sits badly beside a claim to need no cloud, and it was
  not being maintained for this direction.
- **Cost accepted:** there is no continuous integration until a replacement workflow is
  added. `pnpm check` is run by hand until then.
- **Status:** Done

## Not decided

- How a pack is selected at build or run time.
- The format a run record takes.
