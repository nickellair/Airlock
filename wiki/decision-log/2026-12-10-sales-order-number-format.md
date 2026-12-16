# SO numbers are Acme Gourmet's own sales order numbers

**Date:** 10 Dec 2026, refined 11 Dec 2026

## Summary

The SO number typed when acknowledging an order has to be in Acme Gourmet's sales order
format, such as AC-G-ESO/00018 or AC-G-LSO/000012 (D1). One SO number belongs to exactly one
order (D2), clients see it in full (D3), and an order already holding a number in the old
format keeps working (D4). The client code rule from 7 Dec is unchanged (D5), and a
renumbered client is handled by editing its code (D6).

## Decisions

### D1 · An SO number is Acme Gourmet's sales order number
- **Before:** an SO number was free text, such as SO-55021.
- **Decision:** an SO number is `AC-G-`, then the series `ESO` or `LSO`, a slash and a number
  of any length, for example AC-G-LSO/00012 or AC-G-LSO/000012. ESO and LSO are the only
  series. The number has no length limit because both five and six digits occur. Numbers are
  compared exactly as typed, which is safe because the leading zeros are always typed as the
  ERP shows them. The series is not checked against the client (ESO for export customers,
  LSO for local ones). The rule applies when staff type an SO number, correct one, or fill
  one through the Orders import.
- **Status:** ✅ Agreed

### D2 · One SO number, one order
- **Decision:** unchanged from before: an SO number already on another order is refused.
- **Status:** ✅ Agreed

### D3 · Clients see the full SO number
- **Decision:** unchanged from before: the app shows the SO number exactly as typed, series
  included.
- **Status:** ✅ Agreed

### D4 · Numbers already stored are not checked again
- **Decision:** the format is checked where a number is typed or imported, not where one is
  read. An order holding an SO number in the old SO-55021 form still shows in the admin
  panel, the app and the assistant, and is asked for a valid number only if someone corrects
  it.
- **Status:** ✅ Agreed

### D5 · Client codes stay as agreed on 7 Dec
- **Decision:** the client code rule from [the 7 Dec entry](2026-12-07-client-code-format.md)
  is not widened. Customer numbers outside that format do not come to the app.
- **Status:** ✅ Agreed

### D6 · A client may be renumbered
- **Need:** a client's customer number may change.
- **Decision:** nothing is built for it. Staff change the code on the client's Details tab,
  which keeps the client's orders, addresses, prices and sign-ins, because they hang off the
  client, not the code. The known gaps are left as they are: the customer app shows the old
  code until the client signs in again, a Clients import carrying the new code is flagged as
  "Email already used by another client", and the old code is no longer searchable.
- **Status:** ✅ Agreed
