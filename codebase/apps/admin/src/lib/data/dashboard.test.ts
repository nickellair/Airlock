import { describe, expect, it } from "vitest";
import { getDashboardSummary, listRecentOrders } from "./dashboard";
import { ORDERS } from "./mock/fixtures";

/**
 * "Today" and "this week" are date-window arithmetic, which is easy to get
 * subtly wrong and awkward to eyeball on screen.
 *
 * The windows are probed relative to the fixtures' own newest order rather
 * than the real clock, so these assertions cannot start failing simply because
 * time passed since the fixtures were generated.
 */
const newestPlacedAt = ORDERS.map((order) => order.placedAt)
  .sort()
  .at(-1);

describe("getDashboardSummary", () => {
  it("counts the newest order as placed today", async () => {
    // Probe at the order's own instant: it is by definition the same Dubai day.
    const summary = await getDashboardSummary(new Date(newestPlacedAt ?? ""));

    expect(summary.ordersToday).toBeGreaterThan(0);
    expect(summary.ordersThisWeek).toBeGreaterThanOrEqual(summary.ordersToday);
  });

  it("counts nothing as today when probed a year later", async () => {
    const later = new Date(newestPlacedAt ?? "");
    later.setUTCFullYear(later.getUTCFullYear() + 1);

    const summary = await getDashboardSummary(later);

    expect(summary.ordersToday).toBe(0);
    expect(summary.ordersThisWeek).toBe(0);
    // These two do not depend on the date and must survive.
    expect(summary.totalProducts).toBeGreaterThan(200);
    expect(summary.activeClients).toBeGreaterThan(0);
  });

  it("reports the orders awaiting acknowledgement", async () => {
    const summary = await getDashboardSummary(new Date(newestPlacedAt ?? ""));
    const placed = ORDERS.filter((order) => order.status === "placed").length;

    expect(summary.awaitingAcknowledgement).toBe(placed);
  });
});

describe("listRecentOrders", () => {
  it("returns the newest orders first, capped at the limit", async () => {
    const orders = await listRecentOrders(3);

    expect(orders).toHaveLength(3);
    const dates = orders.map((order) => order.placedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("resolves the client name and branch for each row", async () => {
    for (const order of await listRecentOrders()) {
      expect(order.clientName).not.toBe("Unknown client");
      expect(order.branchLabel).toBeTruthy();
      expect(order.estimatedTotalFils).toBeGreaterThan(0);
    }
  });
});
