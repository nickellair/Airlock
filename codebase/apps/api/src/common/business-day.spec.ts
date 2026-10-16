import { describe, expect, it } from "vitest";
import { businessDate, businessDayRange, startOfBusinessDay } from "./business-day.js";

/**
 * Dubai is UTC+4, so a Dubai day starts at 20:00 UTC the day before. Every
 * case below is chosen to straddle that boundary, because that is where the
 * original bug lived.
 */
describe("businessDate", () => {
  it("reads the Dubai calendar date, not the host's", () => {
    expect(businessDate("2026-10-14T19:59:00.000Z")).toBe("2026-10-14");
    expect(businessDate("2026-10-14T20:00:00.000Z")).toBe("2026-10-15");
    expect(businessDate("2026-10-14T22:00:00.000Z")).toBe("2026-10-15");
  });

  it("takes a string or a Date", () => {
    const iso = "2026-10-14T09:00:00.000Z";
    expect(businessDate(iso)).toBe(businessDate(new Date(iso)));
  });
});

describe("startOfBusinessDay", () => {
  it("is 20:00 UTC on the previous day", () => {
    expect(startOfBusinessDay(new Date("2026-10-15T09:00:00.000Z")).toISOString()).toBe(
      "2026-10-14T20:00:00.000Z",
    );
  });

  it("is stable anywhere inside the same Dubai day", () => {
    const early = startOfBusinessDay(new Date("2026-10-14T20:00:00.000Z"));
    const late = startOfBusinessDay(new Date("2026-10-15T19:59:59.000Z"));
    expect(early.toISOString()).toBe(late.toISOString());
  });
});

describe("businessDayRange", () => {
  it("covers exactly today for one day", () => {
    const { from, to } = businessDayRange(new Date("2026-10-15T09:00:00.000Z"), 1);

    expect(from.toISOString()).toBe("2026-10-14T20:00:00.000Z");
    expect(to.toISOString()).toBe("2026-10-15T20:00:00.000Z");
  });

  /** The spec's "this week" is a rolling seven days, today included. */
  it("covers seven days ending at the end of today", () => {
    const { from, to } = businessDayRange(new Date("2026-10-15T09:00:00.000Z"), 7);

    expect(businessDate(from)).toBe("2026-10-09");
    expect(to.getTime() - from.getTime()).toBe(7 * 86_400_000);
  });

  it("crosses a month boundary", () => {
    const { from } = businessDayRange(new Date("2026-10-02T09:00:00.000Z"), 7);
    expect(businessDate(from)).toBe("2026-09-26");
  });
});
