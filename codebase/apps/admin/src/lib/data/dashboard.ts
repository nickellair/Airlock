import { countActiveClients } from "./clients";
import { countAwaitingAcknowledgement, listOrders } from "./orders";
import { catalogueSnapshot } from "./products";
import { db } from "./mock/db";
import type { OrderListItem } from "./view-models";

/**
 * The dashboard's numbers.
 *
 * "Today" and "this week" need the current date, which cannot be read in a
 * prerendered component under `cacheComponents` — Next throws at build time.
 * The caller must therefore render this inside a Suspense boundary, which is
 * also the honest thing to do: these numbers are request-time data.
 */
export interface DashboardSummary {
  ordersToday: number;
  ordersThisWeek: number;
  awaitingAcknowledgement: number;
  activeClients: number;
  totalProducts: number;
}

export async function getDashboardSummary(
  now: Date,
): Promise<DashboardSummary> {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfWeek.getDate() - 6);

  const placedSince = (from: Date) =>
    db.orders.filter((order) => new Date(order.placedAt) >= from).length;

  return {
    ordersToday: placedSince(startOfToday),
    ordersThisWeek: placedSince(startOfWeek),
    awaitingAcknowledgement: await countAwaitingAcknowledgement(),
    activeClients: await countActiveClients(),
    totalProducts: db.products.length,
  };
}

export async function listRecentOrders(limit = 5): Promise<OrderListItem[]> {
  const { rows } = await listOrders({ page: 1 });
  return rows.slice(0, limit);
}

export { catalogueSnapshot };
