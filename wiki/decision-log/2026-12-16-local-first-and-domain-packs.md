# Airlock is local-first, and its business domain is a swappable pack

**Date:** 16 Dec 2026

## Summary

Airlock is an open-source ordering platform that runs with no cloud dependency, and its
purpose is a model lab: a place to test what local models can do on the tasks a real
business app asks of them. The ordering core stays as it is. The business it serves becomes a
pack, and food distribution for Acme Foods, a fictional company, is the first one.

This supersedes D10 of [the 9 Sep entry](2026-09-09-initial-scope.md) (Azure only) and, in
part, D7 of [the 13 Nov entry](2026-11-13-assistant-scope.md) (inference on Azure).

## Decisions

### D1 · Airlock is local-first
- **Decision:** the whole platform runs on one machine or one network with no outbound
  connection: database, API, admin panel, customer app and the model behind the assistant.
  Azure stays as one deployment target and as the cloud baseline local models are compared
  against. It is not a requirement. `infra/` and `azure-pipelines.yml` are unchanged for now.
- **Why:** organisations that cannot send data to a cloud provider, such as air-gapped and
  regulated ones, are the audience the local-first claim is made for. The claim only holds if
  the platform can be shown working with the network off.
- **Status:** ✅ Agreed

### D2 · The purpose is a model lab, inside a working app
- **Decision:** Airlock exists to experiment with model architectures, agentic workflows and
  other techniques, and to test local model capabilities on common tasks. It is framed as **a
  local-first app with a model lab**, not a model lab with a reference app.
- **Why:** a working app gives the tests their credibility. The tasks are the ones the app
  already performs for real: tool calling and multi-step agents (the assistant), structured
  extraction from messy input (imports), search and retrieval (the catalogue), and keeping
  one client's data out of another client's answers.
- **Status:** ✅ Agreed

### D3 · A stable core, swappable domain packs
- **Decision:** the core is organisations ordering from a catalogue approved for them, with
  approvals and an audit trail. The core and its schema stay. A domain is relabelling plus
  data, not a new schema. A **domain pack** holds:
  - vocabulary (the labels for client, address, product and so on),
  - synthetic data generator settings,
  - the assistant's tools and system prompt,
  - test cases.
- **Not doing:** a generic entity engine. A pack configures the core; it does not redefine it.
- **Status:** ✅ Agreed

### D4 · Food distribution is the first pack
- **Decision:** food distribution for Acme Foods, a fictional company, is the first pack.
  `packages/contracts`, the schema and the tests keep its vocabulary for now. Relabelling the
  core for other packs is later work, and a second pack is the real test of whether the seam
  holds.
- **Status:** ✅ Agreed

### D5 · All data is synthetic
- **Decision:** every fixture, seed and test record is generated. No real names, phone
  numbers, addresses, companies or customer records go into the repository, ever. Contact
  emails stay on reserved domains (`.example`, `.invalid`).
- **Status:** ✅ Agreed

## Open questions

- How a pack is selected at build or run time is not designed yet. Stage 0 needs only the
  food pack and a clean seam for the next one.
