import { countActiveClients } from "./clients";
import { countAwaitingAcknowledgement, listOrders } from "./orders";
import { catalogueSnapshot } from "./products";
import { db } from "./mock/db";
import { businessDate, recentBusinessDates } from "@/lib/domain/business-day";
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
  // Day boundaries are Dubai's, not the host's. See lib/domain/business-day.
  const today = businessDate(now);
  const thisWeek = recentBusinessDates(now, 7);

  const placedOn = (matches: (date: string) => boolean) =>
    db.orders.filter((order) => matches(businessDate(order.placedAt))).length;

  return {
    ordersToday: placedOn((date) => date === today),
    ordersThisWeek: placedOn((date) => thisWeek.has(date)),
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
