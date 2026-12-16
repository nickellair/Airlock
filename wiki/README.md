# airlock wiki

**airlock** is a local-first ordering platform with a model lab built into it.

The platform is a closed ordering system. Organisations order from a catalogue approved
for them, at prices set for them, and staff work those orders through a fixed lifecycle
with an audit trail. It runs on your own machine: Postgres, an API, a web admin panel and a
mobile app, with no cloud service required.

The model lab uses that working app to test what local models can do on common tasks:
tool calling and multi-step agents, structured extraction from messy input, search and
retrieval, and keeping one tenant's data out of another's answers. A real app with real
rules is what gives those tests their credibility. See [Model lab](model-lab/readme.md).

## Domain packs

The core is fixed. The business domain is not. A **domain pack** supplies the vocabulary,
the synthetic data, the assistant's tools and prompt, and the test cases for one kind of
business, on top of the same schema.

The first and only pack today is **food distribution**, for **Acme Foods**, a fictitious
food distributor with two divisions, Acme Frozen and Acme Gourmet. Every example in the
product pages comes from it. Its locale is the UAE: prices in AED (stored as integer fils),
5% VAT, and a business day in Dubai time.

All data is synthetic. No real person, company or customer record belongs anywhere in this
repository.

## Start here

| Page | What's in it |
| ---- | ------------ |
| [Product › Overview](product/01-overview.md) | What the platform is, its golden rules, what it is not |
| [Product › Core concepts](product/02-core-concepts.md) | Clients, addresses, products, ranges, prices, orders, roles, sign-in |
| [Product › Customer app](product/03-customer-app.md) | Every screen of the mobile app |
| [Product › Admin panel](product/04-admin-panel.md) | Every screen of the staff panel |
| [Product › AI assistant](product/05-ai-assistant.md) | What the assistant does, and the rules it cannot break |
| [Product › Look and feel](product/06-look-and-feel.md) | The food pack's visual language |
| [Model lab](model-lab/readme.md) | What the lab tests, and what exists today |
| [Engineering](engineering/readme.md) | How the codebase is built, and why |
| [Engineering › Development](engineering/development/readme.md) | Set up a machine and run the apps |
| [Decision log](decision-log/) | Why the platform works the way it does |

## How the pages relate

- **Product pages say what the platform does today.** They are kept current. If code and a
  product page disagree, one of them is a bug.
- **The decision log says why.** Entries are dated and never rewritten to match later
  decisions; a later entry supersedes an earlier one and says so. Code comments cite
  entries as "date D-number", for example "14 Dec 2026 D2".
- **Engineering pages say how.** Infrastructure decisions live in `infra/decision-log/`.
