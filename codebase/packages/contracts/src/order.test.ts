import { describe, expect, it } from "vitest";
import {
  invoiceNumberSchema,
  orderReferenceSchema,
  soNumberSchema,
  storedSoNumberSchema,
} from "./ids.js";
import { orderStatusSchema } from "./order.js";
import { setReferenceNumbersSchema } from "./order-write.js";
import { orderTotals } from "./money.js";

describe("order contract", () => {
  it("accepts a well-formed reference", () => {
    expect(orderReferenceSchema.parse("AC-841205")).toBe("AC-841205");
  });

  it("rejects a malformed reference", () => {
    expect(() => orderReferenceSchema.parse("841205")).toThrow();
  });

  it("knows the three statuses Acme settled on (10 Dec 2026 D1)", () => {
    expect(orderStatusSchema.options).toEqual(["placed", "acknowledged", "delivered"]);
  });

  it("takes SO numbers in Acme Gourmet's format only (10 Dec 2026 D1)", () => {
    for (const good of ["AC-G-LSO/00012", "AC-G-ESO/00018", "AC-G-LSO/000012", "AC-G-LSO/7"]) {
      expect(soNumberSchema.parse(good)).toBe(good);
    }
    for (const bad of [
      "SO-55021",
      "AC-G-LSO/",
      "AC-G-LSO/12A",
      "AC-ALR-LSO/00758",
      "AC-G-XSO/00012",
      "ac-g-lso/00012",
      " AC-G-LSO/00012",
    ]) {
      expect(soNumberSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("still reads an order holding an SO number in the old format (10 Dec 2026 D2)", () => {
    expect(storedSoNumberSchema.parse("SO-55021")).toBe("SO-55021");
  });

  it("takes invoice numbers as digits only", () => {
    expect(invoiceNumberSchema.parse("2026118804")).toBe("2026118804");
    for (const bad of ["", "IN-1", "12 34", "1".repeat(21)]) {
      expect(invoiceNumberSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("refuses a correction that names no number", () => {
    expect(setReferenceNumbersSchema.safeParse({}).success).toBe(false);
    expect(
      setReferenceNumbersSchema.safeParse({ invoiceNumber: "77" }).success,
    ).toBe(true);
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
