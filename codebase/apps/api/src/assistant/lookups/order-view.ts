import {
  orderTotals,
  type AssistantOrder,
  type Order,
  type OrderRevision,
} from "@app/contracts";

/** An order as the assistant may show it, with what Acme changed, if anything. */
export interface AssistantOrderView {
  order: AssistantOrder;
  revision?: OrderRevision;
}

/**
 * Reduces an order to what the Orders screen already shows a client.
 *
 * Totals are computed here with orderTotals and not stored, the same as
 * everywhere else, so the figure in the chat is the figure on the order.
 *
 * The revision is read off the order's history. An order is revised at most
 * once, while it is acknowledged, and the record of it is what Acme confirmed
 * at the time. It is passed through untouched: the assistant reports a
 * change, it does not describe one in its own words.
 */
export function toAssistantOrder(order: Order): AssistantOrderView {
  const revision = order.history.findLast((event) => event.revision)?.revision;

  return {
    order: {
      reference: order.reference,
      status: order.status,
      placedAt: order.placedAt,
      addressLabel: order.address.label,
      ...(order.soNumber ? { soNumber: order.soNumber } : {}),
      lines: order.lines.map((line) => ({
        name: line.name,
        ...(line.code ? { code: line.code } : {}),
        unit: line.unit,
        quantity: line.quantity,
        unitPriceFils: line.unitPriceFils,
      })),
      totals: orderTotals(order.lines),
    },
    ...(revision ? { revision } : {}),
  };
}
