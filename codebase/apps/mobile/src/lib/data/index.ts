import { orderTotals, statusStep, type Order, type OrderTotals } from "@app/contracts";
import { ACCOUNT_MANAGER, ADDRESSES, CLIENT, ACME_CONTACT } from "./fixtures/client";
import { APPROVED_PRODUCTS } from "./fixtures/products.generated";
import { ORDERS } from "./fixtures/orders";
import { ANNOUNCEMENTS } from "./fixtures/announcements";
import type { CartLine, OrderCardVM, ShopProduct } from "./view-models";

/**
 * The data seam.
 *
 * Screens import from here and nowhere else — nothing in src/app or
 * src/components may reach into ./fixtures. That is what makes swapping these
 * for the real NestJS API a change confined to this folder.
 *
 * Reads are plain synchronous functions in this phase because there is no
 * network, but each already takes one serialisable argument and returns view
 * models built from @app/contracts types, so phase 2 turns them async without
 * touching a component.
 */

export { ACCOUNT_MANAGER, ADDRESSES, CLIENT, ACME_CONTACT, ANNOUNCEMENTS };
export type { CartLine, OrderCardVM, ShopProduct };

export function getApprovedProducts(): ShopProduct[] {
  return APPROVED_PRODUCTS;
}

export function getOrders(): Order[] {
  return ORDERS;
}

export function getOrder(reference: string): Order | undefined {
  return ORDERS.find((o) => o.reference === reference);
}

/** Totals for any set of lines. Always via the contract, never hand-summed. */
export function totalsFor(
  lines: readonly { quantity: number; unitPriceFils: number }[],
): OrderTotals {
  return orderTotals(lines);
}

/** An order as the Orders list shows it. */
export function orderCard(order: Order): OrderCardVM {
  const totals = orderTotals(order.lines);

  return {
    reference: order.reference,
    status: order.status,
    placedAt: order.placedAt,
    addressLabel: order.address.label,
    itemCount: order.lines.reduce((n, l) => n + l.quantity, 0),
    estimatedTotalFils: totals.totalFils,
    // Three lines, then "+n more" — enough to recognise the order without
    // turning the card into the order.
    preview: order.lines
      .slice(0, 3)
      .map((l) => ({ quantity: l.quantity, name: l.name })),
  };
}

/** What the client is told while an order sits at its current status. */
export function clientStatusLabel(order: Order): string {
  return statusStep(order.status).clientLabel;
}

/**
 * The demo cart.
 *
 * Phase 1 has no cart state machine, so this is a fixed set of lines. The
 * quantities and products are chosen to produce the spec's own floating-bar
 * example — "AED 1,843.80 · 12 items" — see cart.ts.
 */
export { DEMO_CART, DEMO_CART_BELOW_MOV } from "./fixtures/cart";
