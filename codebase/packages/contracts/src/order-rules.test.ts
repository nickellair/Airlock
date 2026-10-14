import { describe, expect, it } from "vitest";
import { orderTotals } from "./money.js";
import {
  MOV_FILS,
  meetsMinimumOrderValue,
  shortfallToMinimumFils,
} from "./order-rules.js";

/**
 * Decision D4's Minimum Order Value. It lives in a function rather than a
 * database column because two parts of the decision are unresolved — whether
 * it is per client, and whether it is measured before or after VAT.
 */
const cart = (fils: number) =>
  orderTotals([{ quantity: 1, unitPriceFils: fils }]);

describe("meetsMinimumOrderValue", () => {
  it("blocks a cart below the minimum", () => {
    expect(meetsMinimumOrderValue(cart(MOV_FILS - 1))).toBe(false);
  });

  it("allows a cart exactly at the minimum", () => {
    expect(meetsMinimumOrderValue(cart(MOV_FILS))).toBe(true);
  });

  it("measures the subtotal, not the VAT-inclusive total", () => {
    // AED 290 + 5% VAT is AED 304.50, which is over AED 300. The order must
    // still be blocked, because the rule is applied before VAT. This is the
    // assertion to flip if Acme confirms otherwise.
    const justUnder = cart(29_000);
    expect(justUnder.totalFils).toBeGreaterThan(MOV_FILS);
    expect(meetsMinimumOrderValue(justUnder)).toBe(false);
  });

  it("accepts a per-client minimum, for when D4 resolves", () => {
    expect(meetsMinimumOrderValue(cart(10_000), 5_000)).toBe(true);
    expect(meetsMinimumOrderValue(cart(10_000), 20_000)).toBe(false);
  });
});

describe("shortfallToMinimumFils", () => {
  it("reports how much more is needed", () => {
    // "Add AED 45 more to place your order"
    expect(shortfallToMinimumFils(cart(25_500))).toBe(4_500);
  });

  it("is zero once the minimum is met", () => {
    expect(shortfallToMinimumFils(cart(MOV_FILS))).toBe(0);
    expect(shortfallToMinimumFils(cart(MOV_FILS * 2))).toBe(0);
  });
});
