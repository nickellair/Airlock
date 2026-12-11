import { describe, expect, it } from "vitest";
import {
  matches,
  orderQuerySchema,
  paginate,
  parseQuery,
  productQuerySchema,
} from "./queries";

/**
 * These parsers sit between a hand-editable URL and the data layer, so the
 * interesting cases are all the malformed ones.
 */
describe("parseQuery", () => {
  it("reads a well-formed query", () => {
    expect(parseQuery(orderQuerySchema, { status: "placed", page: "2" })).toMatchObject(
      { status: "placed", page: 2 },
    );
  });

  it("falls back rather than throwing on nonsense", () => {
    expect(parseQuery(orderQuerySchema, { page: "abc" }).page).toBe(1);
    expect(parseQuery(orderQuerySchema, { page: "-3" }).page).toBe(1);
    expect(parseQuery(orderQuerySchema, { status: "banana" }).status).toBeUndefined();
  });

  /**
   * Division is free text, not an enum of the divisions we have today: the
   * database column is text for the same reason, because Acme adds and removes
   * divisions (Acme Pantry went on 11 Dec 2026). An unknown division therefore filters to nothing and the
   * screen shows its empty state, rather than being dropped and quietly
   * showing the whole catalogue.
   */
  it("passes an unknown division through to the filter", () => {
    expect(
      parseQuery(productQuerySchema, { division: "Acme Nonexistent" }).division,
    ).toBe("Acme Nonexistent");
  });

  it("takes the first value of a repeated param", () => {
    expect(
      parseQuery(orderQuerySchema, { status: ["placed", "delivered"] }).status,
    ).toBe("placed");
  });

  it("defaults to page 1 when absent", () => {
    expect(parseQuery(orderQuerySchema, {}).page).toBe(1);
  });
});

describe("paginate", () => {
  const rows = Array.from({ length: 120 }, (_, index) => index);

  it("slices the requested page", () => {
    expect(paginate(rows, 1, 50).rows).toHaveLength(50);
    // Page 3 of 120 rows at 50 a page is the last 20.
    expect(paginate(rows, 3, 50).rows).toHaveLength(20);
    expect(paginate(rows, 3, 50).rows.at(0)).toBe(100);
    expect(paginate(rows, 3, 50).total).toBe(120);
  });

  it("returns nothing past the end rather than failing", () => {
    expect(paginate(rows, 99, 50).rows).toEqual([]);
  });
});

describe("matches", () => {
  it("is case-insensitive and matches any field", () => {
    expect(matches("glc-b", "Copper Pot Kitchen", "GLC-B-0001")).toBe(true);
    expect(matches("POT KIT", "Copper Pot Kitchen")).toBe(true);
    expect(matches("zzz", "Copper Pot Kitchen")).toBe(false);
  });

  it("matches everything when there is no query", () => {
    expect(matches(undefined, "anything")).toBe(true);
  });
});
