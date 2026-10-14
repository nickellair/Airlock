import {
  orderStatusSchema,
  orderTotals,
  type Order,
  type OrderStatus,
} from "@app/contracts";
import { db } from "./mock/db";
import { matches, paginate, type OrderQuery } from "./queries";
import type { OrderListItem, Page } from "./view-models";

/** The order book and one order's detail. */

function toListItem(order: Order): OrderListItem {
  const client = db.clients.find(
    (candidate) => candidate.id === order.clientId,
  );
  const { totalFils } = orderTotals(order.lines);

  return {
    reference: order.reference,
    status: order.status,
    clientId: order.clientId,
    clientName: client?.name ?? "Unknown client",
    branchLabel: order.address.label,
    placedAt: order.placedAt,
    itemCount: order.lines.length,
    estimatedTotalFils: totalFils,
    soNumber: order.soNumber,
  };
}

function newestFirst(a: Order, b: Order) {
  return b.placedAt.localeCompare(a.placedAt);
}

export async function listOrders(
  query: OrderQuery,
): Promise<Page<OrderListItem>> {
  const filtered = db.orders
    .filter((order) => !query.status || order.status === query.status)
    .filter((order) => !query.client || order.clientId === query.client)
    .filter((order) => {
      if (!query.q) return true;
      const client = db.clients.find(
        (candidate) => candidate.id === order.clientId,
      );
      // Searchable by order reference, SO number or client name. Not by
      // invoice number: decision D6 removed invoices from the product.
      return matches(
        query.q,
        order.reference,
        order.soNumber ?? "",
        client?.name ?? "",
      );
    })
    .sort(newestFirst)
    .map(toListItem);

  return paginate(filtered, query.page);
}

/** A copy, not a live reference — see the note in clients.ts. */
export async function getOrder(reference: string): Promise<Order | null> {
  const order = db.orders.find((candidate) => candidate.reference === reference);
  return order ? structuredClone(order) : null;
}

/** Orders for one client, for the client page's Orders tab. */
export async function listOrdersForClient(
  clientId: string,
  query: OrderQuery,
): Promise<Page<OrderListItem>> {
  return listOrders({ ...query, client: clientId });
}

/** Totals per status, for the order book's filter chips. */
export async function countOrdersByStatus(): Promise<{
  total: number;
  byStatus: Record<OrderStatus, number>;
}> {
  const byStatus = Object.fromEntries(
    orderStatusSchema.options.map((status) => [status, 0]),
  ) as Record<OrderStatus, number>;

  for (const order of db.orders) {
    byStatus[order.status] += 1;
  }

  return { total: db.orders.length, byStatus };
}

/** How many orders are waiting to be acknowledged — the sidebar badge. */
export async function countAwaitingAcknowledgement(): Promise<number> {
  return db.orders.filter((order) => order.status === "placed").length;
}
