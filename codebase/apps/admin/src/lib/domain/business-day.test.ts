import { describe, expect, it } from "vitest";
import { businessDate, recentBusinessDates } from "./business-day";

/**
 * These exist because of a real bug: the dashboard originally derived "today"
 * from the host's local midnight, so an order placed at 09:00 UTC counted as
 * a different day on a machine in IST. Day boundaries must be Dubai's.
 */
describe("businessDate", () => {
  it("uses Dubai's calendar date, not the host's", () => {
    // 22:00 UTC is already the next day in Dubai (UTC+4).
    expect(businessDate("2026-10-14T22:00:00.000Z")).toBe("2026-10-15");
    // 19:59 UTC is still the same day.
    expect(businessDate("2026-10-14T19:59:00.000Z")).toBe("2026-10-14");
    // Dubai midnight exactly.
    expect(businessDate("2026-10-14T20:00:00.000Z")).toBe("2026-10-15");
  });

  it("accepts a Date or an ISO string", () => {
    const iso = "2026-10-14T09:00:00.000Z";
    expect(businessDate(iso)).toBe(businessDate(new Date(iso)));
  });

  it("returns a sortable YYYY-MM-DD string", () => {
    const dates = [
      businessDate("2026-10-09T09:00:00.000Z"),
      businessDate("2026-10-14T09:00:00.000Z"),
      businessDate("2026-09-30T09:00:00.000Z"),
    ];
    expect([...dates].sort()).toEqual([
      "2026-09-30",
      "2026-10-09",
      "2026-10-14",
    ]);
  });
});

describe("recentBusinessDates", () => {
  it("covers a rolling window including today", () => {
    const window = recentBusinessDates(new Date("2026-10-14T09:00:00.000Z"), 7);

    expect(window.size).toBe(7);
    expect(window.has("2026-10-14")).toBe(true);
    expect(window.has("2026-10-08")).toBe(true);
    expect(window.has("2026-10-07")).toBe(false);
  });

  it("crosses a month boundary", () => {
    const window = recentBusinessDates(new Date("2026-10-02T09:00:00.000Z"), 7);

    expect(window.has("2026-09-26")).toBe(true);
    expect(window.has("2026-10-02")).toBe(true);
  });
});
