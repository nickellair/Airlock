import type { Order, OrderStatus } from "@app/contracts";
import { api, maybe } from "@/lib/api/client";
import type { OrderQuery } from "./queries";
import type { OrderListItem, Page } from "./view-models";

/** The order book. Newest first, which is what the spec asks for. */
export async function listOrders(query: OrderQuery): Promise<Page<OrderListItem>> {
  return api.get("/orders", {
    q: query.q,
    page: query.page,
    status: query.status,
    client: query.client,
  });
}

export async function getOrder(reference: string): Promise<Order | null> {
  return maybe(api.get<Order>(`/orders/${encodeURIComponent(reference)}`));
}

export async function listOrdersForClient(
  clientId: string,
  query: OrderQuery,
): Promise<Page<OrderListItem>> {
  return listOrders({ ...query, client: clientId });
}

interface OrderCounts {
  total: number;
  byStatus: Record<OrderStatus, number>;
  awaitingAcknowledgement: number;
}

export async function countOrdersByStatus(): Promise<{
  total: number;
  byStatus: Record<OrderStatus, number>;
}> {
  const { total, byStatus } = await api.get<OrderCounts>("/orders/counts");
  return { total, byStatus };
}

/** The sidebar badge. */
export async function countAwaitingAcknowledgement(): Promise<number> {
  const { awaitingAcknowledgement } = await api.get<OrderCounts>("/orders/counts");
  return awaitingAcknowledgement;
}
