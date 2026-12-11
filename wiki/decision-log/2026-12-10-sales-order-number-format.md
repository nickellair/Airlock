# SO numbers are Acme Gourmet's own sales order numbers

**Date:** 10 Dec 2026, follow-up answers 11 Dec 2026 · **With:** Acme Foods, relayed by the project lead · **Channel:** screenshots of Acme's sales order and customer lists, then Acme's answers to the questions below

## Summary

Acme showed how its sales order numbers look: AC-G-ESO/00018, AC-G-LSO/000012 and so on.
The SO number typed when acknowledging an order now has to be in Acme Gourmet's format
(D1), one SO number belongs to exactly one order (D2), clients see it in full (D3), and an
order already holding a number in the old format keeps working (D4). The client code rule
from 7 Dec is unchanged (D5), and a renumbered client is handled by editing its code (D6).

## Decisions

### D1 · An SO number is Acme Gourmet's sales order number

- **Proposal:** §2.7 reference numbers: an SO number such as SO-55021.
- **Acme said:** a screenshot of its sales orders, numbered AC-G-ESO/00018 and
  AC-G-LSO/000012. On 11 Dec: ESO and LSO are the only series, the leading zeros are
  always typed exactly as the ERP shows them, and no other Acme company's sales orders
  are in scope (an AC-ALR number in the screenshot is not one the app will see).
- **Decision:** an SO number is `AC-G-`, then the series `ESO` or `LSO`, a slash and a
  number of any length, for example AC-G-LSO/00012 or AC-G-LSO/000012. The number has no
  length limit because Acme's list shows both five and six digits. Numbers are compared
  exactly as typed, which is safe because Acme always types the zeros. The series is not
  checked against the client (ESO for export customers, LSO for local ones): the
  project lead chose to leave that alone. The rule applies when staff type an SO number,
  correct one, or fill one through the Orders import.
- **Status:** ✅ Agreed · 📝 Wiki updated
- **Wiki to update:** `product/02-core-concepts.md` (reference numbers),
  `product/05-ai-assistant.md` (order card example)

### D2 · One SO number, one order

- **Acme said:** every app order gets exactly one SO number.
- **Decision:** unchanged from today: an SO number already on another order is refused.
- **Status:** ✅ Agreed

### D3 · Clients see the full SO number

- **Acme said:** clients may see the full number, series included.
- **Decision:** unchanged from today: the app shows the SO number exactly as typed.
- **Status:** ✅ Agreed

### D4 · Numbers already stored are not checked again

- **Decision:** the format is checked where a number is typed or imported, not where one
  is read. An order holding an SO number in the old SO-55021 form still shows in the
  admin panel, the app and the assistant, and is asked for a valid number only if
  someone corrects it.
- **Status:** ✅ Agreed

### D5 · Client codes stay as agreed on 7 Dec

- **Acme said:** a screenshot of its customer list, GEC-T-0082 to GLC-A-0007. On 11 Dec: no
  GBD customers are coming to the app.
- **Decision:** every code in the screenshot already passes the rule from
  [the 7 Dec entry](2026-12-07-client-code-format.md). The rule is not widened, and the
  7 Dec question about GBD-X101 and GBD-X102 is closed: neither comes to the app.
- **Status:** ✅ Agreed

### D6 · Acme may renumber a client

- **Acme said:** a client's customer number may change.
- **Decision:** nothing is built for it. Staff change the code on the client's Details
  tab, which keeps the client's orders, addresses, prices and sign-ins, because they hang
  off the client, not the code. The project lead chose to leave the known gaps as they
  are: the customer app shows the old code until the client signs in again, a Clients
  import carrying the new code is flagged as "Email already used by another client", and
  the old code is no longer searchable.
- **Status:** ✅ Agreed

## Open questions

- Should C180 (a counter cash-sale account with live sales orders) be able to order
  through the app?
- What does an invoice number look like? It is assumed to be digits only.

## Next steps

- Ask Acme the two questions above.
