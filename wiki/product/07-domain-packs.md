# Domain packs

The core is fixed and knows nothing about any one business. A **domain pack** supplies
everything that is particular to one kind of procurement. A pack configures the core; it
does not redefine it, and there is no generic entity engine.

## What a pack supplies

| Part | What it is |
| ---- | ---------- |
| **Vocabulary** | The labels for client, address, product, division and so on |
| **Data** | A generator: products from an open dataset with every brand replaced by an invented one, and generated clients, people, addresses, prices and order history, from a fixed random seed |
| **Locale** | Currency, tax rate and the timezone a business day is measured in |
| **Formats** | Order reference, staff order number and client code |
| **Limits** | The minimum order value |
| **Assistant** | Its name, system prompt and tool descriptions |
| **Look** | Palette, typography and photography |
| **Test cases** | Evaluation cases for the lab, and fixtures for the test suites |

## The food distribution pack

The first pack, and the only one that exists today. Acme Foods is fictitious.

| Setting | Value |
| ------- | ----- |
| Client | A restaurant group, hotel or caterer |
| Staff | The distributor's people |
| Divisions | Acme Frozen, Acme Gourmet |
| Unit of ordering | Carton, with a packing such as "10 x 1kg" |
| Currency | AED, stored as integer fils |
| Tax | VAT at 5% |
| Business day | Dubai time |
| Minimum order value | AED 300, before VAT |
| Order reference | `AC-` and six digits |
| Staff order number | The distributor's sales order (SO) number, such as `AC-G-LSO/00012` |
| Client code | Three letters, a dash, one letter or digit, a dash and four digits |
| Assistant | "Acme Assistant" |
| Product data | USDA FoodData Central, public domain, brands replaced |

## The maintenance parts pack

The second pack. **Planned, not built.** The mapping below is a proposal to be settled when
the pack is designed.

| Core term | Food pack | Maintenance parts, proposed |
| --------- | --------- | --------------------------- |
| Client | A business that buys from the distributor | A site, plant or department that requisitions parts |
| Staff | The distributor's people | Stores and procurement staff |
| Delivery address | An outlet or kitchen | A workshop, bay or store room |
| Product | A food item | A spare part or consumable |
| Division | Acme Frozen, Acme Gourmet | A trade, such as mechanical or electrical |
| Unit and packing | Carton, "10 x 1kg" | Each, or a box of a stated count |
| Client price | The price fixed for that client | The cost charged to that department |
| Staff order number | Sales order number | Issue or work order number |

It exists to test the seam. If both packs pass the same suites with no change to the core
between them, the core is domain-agnostic in fact and not only in name.

## Where the seam is today

It is not clean yet. The food pack's vocabulary and values are spread through the code:
the name "Acme" appears in over two hundred source files, and the currency, tax rate and
business day are written into the contracts and the schema. Lifting them out into a pack
is scheduled work, and it comes after the lab's first results.

How a pack is chosen at build or run time is not decided.
