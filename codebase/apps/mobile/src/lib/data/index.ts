import {
  orderTotals,
  statusStep,
  type AssistantOrder,
  type Order,
  type OrderRevision,
  type OrderTotals,
} from "@app/contracts";
import { ACCOUNT_MANAGER, ADDRESSES, CLIENT, ACME_CONTACT, PROFILE } from "./fixtures/client";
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

export { ACCOUNT_MANAGER, ADDRESSES, CLIENT, ACME_CONTACT, PROFILE, ANNOUNCEMENTS };
export type { CartLine, OrderCardVM, ShopProduct };

export function getApprovedProducts(): ShopProduct[] {
  return APPROVED_PRODUCTS;
}

/**
 * The demo client's favourites: a handful spread through the range, so the
 * Favourites tab has something in it and the hearts in Shop are visibly mixed.
 */
export function getFavourites(): string[] {
  return [0, 6, 19, 41, 88]
    .map((index) => APPROVED_PRODUCTS[index]?.productId)
    .filter((id): id is string => id !== undefined);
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

/**
 * The change Acme made to this order, if they made one.
 *
 * The newest `revised` event, because history is oldest-first and only the
 * latest state is worth showing. Today an order can be revised only once, as
 * part of being acknowledged, but reading the last one rather than the first
 * means that staying true costs nothing if that ever changes.
 */
export function latestRevision(order: Order): OrderRevision | undefined {
  for (let i = order.history.length - 1; i >= 0; i -= 1) {
    const event = order.history[i];
    if (event?.kind === "revised" && event.revision) return event.revision;
  }

  return undefined;
}

/** An order as the Orders list shows it. */
export function orderCard(order: Order): OrderCardVM {
  const totals = orderTotals(order.lines);
  const revision = latestRevision(order);

  return {
    revised: revision !== undefined,
    shortItems: revision?.lines.length ?? 0,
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

/**
 * An order the Acme Assistant showed, as the order card draws it.
 *
 * The assistant's order carries no history, so it never shows the "items
 * short" flag; a revision comes as its own card under it instead.
 */
export function assistantOrderCard(order: AssistantOrder): OrderCardVM {
  return {
    revised: false,
    shortItems: 0,
    reference: order.reference,
    status: order.status,
    placedAt: order.placedAt,
    addressLabel: order.addressLabel,
    itemCount: order.lines.reduce((n, l) => n + l.quantity, 0),
    estimatedTotalFils: order.totals.totalFils,
    preview: order.lines.slice(0, 3).map((l) => ({ quantity: l.quantity, name: l.name })),
    ...(order.soNumber ? { soNumber: order.soNumber } : {}),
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
