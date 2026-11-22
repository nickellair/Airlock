import { describe, expect, it } from "vitest";
import {
  cartReducer,
  itemCountOf,
  mergeProposal,
  minimumFor,
  quantityOf,
} from "./cart-state";
import type { CartLine, ShopProduct } from "@/lib/data";

function product(productId: string, moq?: number): ShopProduct {
  return {
    productId,
    code: productId.toUpperCase(),
    name: `Product ${productId}`,
    packing: "1 x 1kg",
    unit: "kg",
    basePriceFils: 1_000,
    clientPriceFils: 1_000,
    isCustomPrice: false,
    division: "Acme Frozen",
    category: "Spices & Nuts",
    brand: "Acme",
    ...(moq === undefined ? {} : { moq }),
  };
}

const PLAIN = product("plain");
const MIN_FIVE = product("minfive", 5);

const lineOf = (p: ShopProduct, quantity: number): CartLine => ({
  product: p,
  quantity,
});

describe("adding", () => {
  it("starts a plain product at one", () => {
    const next = cartReducer([], { type: "add", product: PLAIN });

    expect(next).toHaveLength(1);
    expect(next[0]?.quantity).toBe(1);
  });

  it("starts a product at its MOQ, not at one", () => {
    const next = cartReducer([], { type: "add", product: MIN_FIVE });

    expect(next[0]?.quantity).toBe(5);
  });

  // + ADD is swapped for a stepper as soon as the quantity is non-zero, so
  // this only happens on a double tap. It must not discard a chosen quantity.
  it("increases rather than resetting when the line already exists", () => {
    const next = cartReducer([lineOf(MIN_FIVE, 9)], {
      type: "add",
      product: MIN_FIVE,
    });

    expect(next).toHaveLength(1);
    expect(next[0]?.quantity).toBe(10);
  });

  it("appends a second product without disturbing the first", () => {
    const next = cartReducer([lineOf(PLAIN, 3)], {
      type: "add",
      product: MIN_FIVE,
    });

    expect(next.map((l) => l.product.productId)).toEqual(["plain", "minfive"]);
    expect(next[0]?.quantity).toBe(3);
  });

  it("does not mutate the array it was given", () => {
    const before: CartLine[] = [lineOf(PLAIN, 1)];
    cartReducer(before, { type: "add", product: MIN_FIVE });

    expect(before).toHaveLength(1);
  });
});

describe("decreasing", () => {
  it("steps down while above the floor", () => {
    const next = cartReducer([lineOf(PLAIN, 2)], {
      type: "decrease",
      productId: "plain",
    });

    expect(next[0]?.quantity).toBe(1);
  });

  // The whole point of the MOQ rule: 5 does not become 4.
  it("removes the line instead of dropping below an MOQ", () => {
    const next = cartReducer([lineOf(MIN_FIVE, 5)], {
      type: "decrease",
      productId: "minfive",
    });

    expect(next).toEqual([]);
  });

  it("steps down normally while above the MOQ", () => {
    const next = cartReducer([lineOf(MIN_FIVE, 6)], {
      type: "decrease",
      productId: "minfive",
    });

    expect(next[0]?.quantity).toBe(5);
  });

  it("removes a plain line at one rather than leaving a zero", () => {
    const next = cartReducer([lineOf(PLAIN, 1)], {
      type: "decrease",
      productId: "plain",
    });

    expect(next).toEqual([]);
  });

  it("leaves other lines alone when one is removed", () => {
    const next = cartReducer([lineOf(PLAIN, 1), lineOf(MIN_FIVE, 7)], {
      type: "decrease",
      productId: "plain",
    });

    expect(next).toHaveLength(1);
    expect(next[0]?.product.productId).toBe("minfive");
    expect(next[0]?.quantity).toBe(7);
  });
});

describe("removing and clearing", () => {
  it("removes regardless of the MOQ", () => {
    const next = cartReducer([lineOf(MIN_FIVE, 50)], {
      type: "remove",
      productId: "minfive",
    });

    expect(next).toEqual([]);
  });

  it("clears every line", () => {
    const next = cartReducer([lineOf(PLAIN, 1), lineOf(MIN_FIVE, 5)], {
      type: "clear",
    });

    expect(next).toEqual([]);
  });
});

// A stale row or a double tap can dispatch against a line that has already
// gone. None of these may throw or invent a line.
describe("actions against a product that is not in the cart", () => {
  it.each(["increase", "decrease", "remove"] as const)(
    "%s leaves the cart untouched",
    (type) => {
      const before: CartLine[] = [lineOf(PLAIN, 2)];
      const next = cartReducer(before, { type, productId: "ghost" });

      expect(next).toEqual(before);
    },
  );
});

describe("helpers", () => {
  it("reads a quantity, and zero for an absent product", () => {
    const lines = [lineOf(PLAIN, 4)];

    expect(quantityOf(lines, "plain")).toBe(4);
    expect(quantityOf(lines, "ghost")).toBe(0);
  });

  it("counts units rather than lines", () => {
    expect(itemCountOf([lineOf(PLAIN, 4), lineOf(MIN_FIVE, 5)])).toBe(9);
    expect(itemCountOf([])).toBe(0);
  });

  it("falls back to one when a product has no MOQ", () => {
    expect(minimumFor(PLAIN)).toBe(1);
    expect(minimumFor(MIN_FIVE)).toBe(5);
  });
});

describe("taking in an Acme Assistant proposal", () => {
  const OTHER = product("other");

  it("raises a line that is lower than proposed", () => {
    const next = mergeProposal([lineOf(PLAIN, 2)], [{ product: PLAIN, quantity: 5 }]);
    expect(next).toEqual([lineOf(PLAIN, 5)]);
  });

  it("never lowers a line that is higher than proposed", () => {
    const next = mergeProposal([lineOf(PLAIN, 9)], [{ product: PLAIN, quantity: 5 }]);
    expect(next[0]?.quantity).toBe(9);
  });

  it("refreshes the product row even when the quantity stays", () => {
    const repriced = { ...PLAIN, clientPriceFils: 2_000 };
    const next = mergeProposal([lineOf(PLAIN, 9)], [{ product: repriced, quantity: 5 }]);
    expect(next[0]?.product.clientPriceFils).toBe(2_000);
  });

  it("leaves a line the proposal does not mention exactly as it was", () => {
    const untouched = lineOf(OTHER, 3);
    const next = mergeProposal([untouched], [{ product: PLAIN, quantity: 1 }]);
    expect(next[0]).toBe(untouched);
  });

  it("appends a new line at no less than its minimum", () => {
    const next = mergeProposal([], [{ product: MIN_FIVE, quantity: 2 }]);
    expect(next).toEqual([lineOf(MIN_FIVE, 5)]);
  });

  it("never removes a line, and an empty proposal changes nothing", () => {
    const lines = [lineOf(PLAIN, 1), lineOf(OTHER, 2)];
    expect(mergeProposal(lines, [])).toBe(lines);
    expect(mergeProposal(lines, [{ product: PLAIN, quantity: 1 }])).toHaveLength(2);
  });

  it("changes nothing the second time the same proposal is taken in", () => {
    const proposal = [{ product: PLAIN, quantity: 4 }, { product: MIN_FIVE, quantity: 1 }];
    const once = mergeProposal([lineOf(OTHER, 1)], proposal);
    expect(mergeProposal(once, proposal)).toBe(once);
  });

  it("keeps the object of a line that ends as it was", () => {
    const kept = lineOf(PLAIN, 9);
    const next = mergeProposal([kept], [
      { product: PLAIN, quantity: 5 },
      { product: OTHER, quantity: 1 },
    ]);
    expect(next[0]).toBe(kept);
    expect(next).toHaveLength(2);
  });

  it("takes the larger quantity when a product is proposed twice", () => {
    const next = mergeProposal([], [
      { product: PLAIN, quantity: 4 },
      { product: PLAIN, quantity: 2 },
    ]);
    expect(next).toEqual([lineOf(PLAIN, 4)]);
  });

  it("is the reducer's merge action", () => {
    const next = cartReducer([lineOf(PLAIN, 1)], {
      type: "merge",
      lines: [{ product: PLAIN, quantity: 3 }],
    });
    expect(next[0]?.quantity).toBe(3);
  });

  it("does not modify the cart it was given", () => {
    const lines = [lineOf(PLAIN, 1)];
    mergeProposal(lines, [{ product: PLAIN, quantity: 3 }]);
    expect(lines[0]?.quantity).toBe(1);
  });
});
