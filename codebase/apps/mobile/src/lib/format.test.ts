import { describe, expect, it } from "vitest";
import {
  formatAed,
  formatAedAmount,
  formatDate,
  formatDateTime,
  initial,
  itemCount,
} from "./format";

describe("formatAed", () => {
  it("renders the exact strings the spec pins", () => {
    // wiki/product/03-customer-app.md: "AED 1,843.80", never "1843.8".
    expect(formatAed(184380)).toBe("AED 1,843.80");
    // The product card's own example.
    expect(formatAed(17200)).toBe("AED 172.00");
  });

  it("keeps two decimals at the edges", () => {
    expect(formatAed(0)).toBe("AED 0.00");
    expect(formatAed(5)).toBe("AED 0.05");
    expect(formatAed(50)).toBe("AED 0.50");
    expect(formatAed(100)).toBe("AED 1.00");
  });

  it("groups every three digits, however large", () => {
    expect(formatAed(99999)).toBe("AED 999.99");
    expect(formatAed(100000)).toBe("AED 1,000.00");
    expect(formatAed(123456789)).toBe("AED 1,234,567.89");
  });

  it("exposes the bare amount for split rendering", () => {
    expect(formatAedAmount(184380)).toBe("1,843.80");
  });
});

describe("formatDate", () => {
  it("renders the look-and-feel wording", () => {
    expect(formatDate("2026-06-16T09:14:00.000Z")).toContain("Jun 2026");
  });

  it("puts a zero-padded time on the timeline", () => {
    expect(formatDateTime("2026-06-16T09:14:00.000Z")).toMatch(
      /^\d{1,2} Jun, \d{2}:\d{2}$/,
    );
  });
});

describe("initial", () => {
  it("takes the first letter, uppercased", () => {
    expect(initial("Copper Pot Kitchen")).toBe("B");
    expect(initial("  saltwater fish bar")).toBe("B");
  });

  it("never renders an empty avatar", () => {
    expect(initial("")).toBe("?");
    expect(initial("   ")).toBe("?");
  });
});

describe("itemCount", () => {
  it("pluralises", () => {
    expect(itemCount(1)).toBe("1 item");
    expect(itemCount(12)).toBe("12 items");
    expect(itemCount(0)).toBe("0 items");
  });
});
