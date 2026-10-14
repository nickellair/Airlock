import { orderTotals, type Order } from "@app/contracts";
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

export async function getOrder(reference: string): Promise<Order | null> {
  return db.orders.find((order) => order.reference === reference) ?? null;
}

/** Orders for one client, for the client page's Orders tab. */
export async function listOrdersForClient(
  clientId: string,
  query: OrderQuery,
): Promise<Page<OrderListItem>> {
  return listOrders({ ...query, client: clientId });
}

/** How many orders are waiting to be acknowledged — the sidebar badge. */
export async function countAwaitingAcknowledgement(): Promise<number> {
  return db.orders.filter((order) => order.status === "placed").length;
}
