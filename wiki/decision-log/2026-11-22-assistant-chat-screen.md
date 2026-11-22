# The Acme Assistant chat screen: how it handles the cart and the conversation

**Date:** 22 Nov 2026 · **With:** internal (product, engineering) · **Channel:** internal

## Summary

The chat screen in the customer app was built on 22 Nov, against the assistant
already live on the API. Four questions about its behaviour were settled
before building. One of them changes the product page: the chat's cart card
leads to the Cart screen instead of placing the order itself.

## Decisions

### D1 · The cart card leads to the Cart screen; the chat places no order
- **Proposal:** [AI Assistant](../product/05-ai-assistant.md), "a mini cart card
  inside the chat ... with a big Place order button".
- **Decision:** the cart card shows what the assistant added, the subtotal
  before VAT and any shortfall against the minimum order value. Its one button,
  "Review and place order", closes the chat onto the Cart screen. The address is
  chosen and the order placed there, exactly as for an order built by hand.
- **Why:** one way to place an order. A second placement in the chat would need
  its own address choice and its own handling of failures, and could disagree
  with the Cart screen, which decision D5 of the
  [assistant scope entry](2026-11-13-assistant-scope.md) rules out.
- **Status:** 📝 Wiki updated

### D2 · What the assistant proposes goes into the cart at once
- **Decision:** items go into the cart as the reply appears, and the tab badge
  updates straight away. A proposal may only add a line or raise a quantity;
  it never lowers or removes one (D11 of the scope entry).
- **Status:** ✅ Agreed

### D3 · A conversation lasts until the app is closed
- **Decision:** the conversation is held in memory, like the cart. Closing and
  reopening the chat continues it. Quitting the app or signing out starts a new
  one. Nothing is written to the device.
- **Why:** the server never gives an earlier conversation back (D12 of the
  scope entry), and keeping one on the device would need storage the app does
  not have today.
- **Status:** ✅ Agreed

### D4 · A product card in the chat has a single Add button
- **Decision:** a product the assistant shows can be added with one tap, at its
  minimum quantity, as on Shop. There is no stepper. Changing a quantity is done
  on the Cart screen.
- **Status:** ✅ Agreed

## Open questions
- None from this entry. The Cart screen's address picker does not yet keep the
  address chosen, which predates the chat and is unchanged by it.
