import type { DashboardSummary } from "@app/contracts";
import { api } from "@/lib/api/client";
import type { OrderListItem } from "./view-models";

/**
 * The dashboard's numbers.
 *
 * "Today" is a Dubai day, and the API decides where that boundary falls — it
 * has the clock and the index to answer it. This used to be computed here by
 * pulling every order into JavaScript, which is also where the timezone bug
 * lived.
 *
 * These are request-time data, so the caller must render them inside a
 * Suspense boundary.
 */
export type { DashboardSummary };

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return api.get("/dashboard/summary");
}

export async function listRecentOrders(limit = 5): Promise<OrderListItem[]> {
  return api.get("/dashboard/recent-orders", { limit });
}

export async function catalogueSnapshot(): Promise<
  { division: string; total: number; active: number }[]
> {
  return api.get("/dashboard/catalogue");
}
