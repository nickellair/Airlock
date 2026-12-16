import { describe, expect, it } from "vitest";
import { formatAed, formatDate, initial, parseAedToFils } from "./format";

describe("formatAed", () => {
  it("renders fils as AED with two decimals", () => {
    expect(formatAed(17200)).toContain("172.00");
    expect(formatAed(0)).toContain("0.00");
    expect(formatAed(5)).toContain("0.05");
  });
});

describe("parseAedToFils", () => {
  it("accepts what people actually type", () => {
    expect(parseAedToFils("172")).toBe(17200);
    expect(parseAedToFils("172.00")).toBe(17200);
    expect(parseAedToFils("AED 172")).toBe(17200);
    expect(parseAedToFils(" 1,250.50 ")).toBe(125050);
  });

  it("rejects anything that is not a usable price", () => {
    expect(parseAedToFils("")).toBeNull();
    expect(parseAedToFils("abc")).toBeNull();
    expect(parseAedToFils("-5")).toBeNull();
    // More than two decimals is a typo, not a price.
    expect(parseAedToFils("2.5646")).toBeNull();
  });

  it("round-trips through formatAed", () => {
    const fils = parseAedToFils("42.50");
    expect(fils).toBe(4250);
    expect(formatAed(fils ?? 0)).toContain("42.50");
  });
});

describe("dates and initials", () => {
  it("formats an ISO date the way the look-and-feel asks", () => {
    expect(formatDate("2026-06-16T09:12:00.000Z")).toBe("16 Jun 2026");
  });

  it("takes the first letter for an avatar", () => {
    expect(initial("Copper Pot Kitchen")).toBe("C");
    expect(initial("  sam")).toBe("S");
    expect(initial("")).toBe("?");
  });
});
