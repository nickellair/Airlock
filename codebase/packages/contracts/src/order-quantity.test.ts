import { describe, expect, it } from "vitest";
import {
  minimumQuantity,
  raiseToMinimum,
  statedMinimum,
} from "./order-quantity.js";

/**
 * The minimum quantity is asked for in three places: when an order is placed,
 * when the cart adds a line, and when the assistant proposes one. They have to
 * give the same answer, or a client is offered a line that placement refuses.
 */
describe("minimumQuantity", () => {
  it("lets the client's own minimum win over the product's", () => {
    expect(minimumQuantity(12, 6)).toBe(12);
    expect(minimumQuantity(2, 6)).toBe(2);
  });

  it("falls back to the product's minimum", () => {
    expect(minimumQuantity(undefined, 6)).toBe(6);
    expect(minimumQuantity(null, 6)).toBe(6);
  });

  it("is one when neither is set", () => {
    expect(minimumQuantity(undefined, undefined)).toBe(1);
    expect(minimumQuantity(null, null)).toBe(1);
  });
});

describe("statedMinimum", () => {
  it("picks the same minimum as minimumQuantity whenever one is set", () => {
    expect(statedMinimum(12, 6)).toBe(12);
    expect(statedMinimum(null, 6)).toBe(6);
  });

  it("is absent, not one, when Acme has set none, so no row shows a minimum", () => {
    expect(statedMinimum(null, null)).toBeUndefined();
  });
});

describe("raiseToMinimum", () => {
  it("raises a quantity below the minimum", () => {
    expect(raiseToMinimum(2, 6)).toBe(6);
  });

  it("leaves a quantity at or above the minimum alone", () => {
    expect(raiseToMinimum(6, 6)).toBe(6);
    expect(raiseToMinimum(9, 6)).toBe(9);
  });
});
