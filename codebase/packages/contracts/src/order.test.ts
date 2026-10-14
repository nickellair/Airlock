import { describe, expect, it } from "vitest";
import { orderReferenceSchema, soNumberSchema } from "./ids.js";
import { orderStatusSchema } from "./order.js";
import { orderTotals } from "./money.js";

describe("order contract", () => {
  it("accepts a well-formed reference", () => {
    expect(orderReferenceSchema.parse("AC-841205")).toBe("AC-841205");
  });

  it("rejects a malformed reference", () => {
    expect(() => orderReferenceSchema.parse("841205")).toThrow();
  });

  it("knows the four statuses the wiki defines", () => {
    expect(orderStatusSchema.options).toHaveLength(4);
  });

  it("accepts a well-formed SO number", () => {
    expect(soNumberSchema.parse("SO-55021")).toBe("SO-55021");
    expect(() => soNumberSchema.parse("55021")).toThrow();
  });
});

describe("orderTotals", () => {
  it("sums lines and adds 5% VAT", () => {
    const totals = orderTotals([
      { quantity: 2, unitPriceFils: 17200 },
      { quantity: 1, unitPriceFils: 5000 },
    ]);
    expect(totals.subtotalFils).toBe(39400);
    expect(totals.vatFils).toBe(1970);
    expect(totals.totalFils).toBe(41370);
  });

  it("computes VAT once on the subtotal, not per line", () => {
    // Per-line rounding would give 2 + 2 = 4 fils; on the subtotal it is 3.
    const lines = [
      { quantity: 1, unitPriceFils: 33 },
      { quantity: 1, unitPriceFils: 33 },
    ];
    expect(orderTotals(lines).vatFils).toBe(3);
  });

  it("handles an empty order", () => {
    expect(orderTotals([])).toEqual({
      subtotalFils: 0,
      vatFils: 0,
      totalFils: 0,
    });
  });
});
