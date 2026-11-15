import { describe, expect, it } from "vitest";
import type { ClientProductRow } from "@app/contracts";
import { proposeCart, reorderRequests, usualRequests } from "./propose-cart.js";

/**
 * The cart the assistant proposes.
 *
 * The assistant is a second way to fill the cart, not a second set of rules:
 * a client must never get a different answer from the chat than from the
 * Cart screen or from placing the order. So every case here is one of those
 * rules, asked of the proposal.
 */
const product = (
  productId: string,
  clientPriceFils: number,
  moq?: number,
): ClientProductRow => ({
  productId,
  code: productId.toUpperCase(),
  name: `Product ${productId}`,
  packing: "",
  unit: "carton",
  basePriceFils: clientPriceFils,
  clientPriceFils,
  ...(moq ? { moq } : {}),
  isCustomPrice: false,
  division: "Acme Frozen",
  category: "Poultry",
  brand: "",
});

describe("proposeCart: minimum quantity", () => {
  it("raises a request below the minimum and records what was asked for", () => {
    const proposal = proposeCart({
      deviceCart: [],
      known: [product("a", 1_000, 6)],
      requests: [{ productId: "a", quantity: 2, mode: "add" }],
    });
    expect(proposal.lines).toEqual([
      { product: product("a", 1_000, 6), quantity: 6, raisedFrom: 2 },
    ]);
  });

  it("leaves a quantity above the minimum alone", () => {
    const proposal = proposeCart({
      deviceCart: [],
      known: [product("a", 1_000, 6)],
      requests: [{ productId: "a", quantity: 9, mode: "add" }],
    });
    expect(proposal.lines[0]).toMatchObject({ quantity: 9 });
    expect(proposal.lines[0]?.raisedFrom).toBeUndefined();
  });

  it("counts what the cart already holds before raising", () => {
    // Holds 4, asks for 1 more, minimum 6: five would be below the minimum.
    const proposal = proposeCart({
      deviceCart: [{ productId: "a", quantity: 4 }],
      known: [product("a", 1_000, 6)],
      requests: [{ productId: "a", quantity: 1, mode: "add" }],
    });
    expect(proposal.lines[0]).toMatchObject({ quantity: 6, raisedFrom: 5 });
  });

  it("treats a product with no minimum as a minimum of one", () => {
    const proposal = proposeCart({
      deviceCart: [],
      known: [product("a", 1_000)],
      requests: [{ productId: "a", quantity: 1, mode: "add" }],
    });
    expect(proposal.lines[0]).toMatchObject({ quantity: 1 });
    expect(proposal.lines[0]?.raisedFrom).toBeUndefined();
  });
});

describe("proposeCart: minimum order value", () => {
  it("reports the shortfall for a cart below AED 300", () => {
    // 2 x 118.00 = 236.00, so 64.00 short.
    const proposal = proposeCart({
      deviceCart: [],
      known: [product("a", 11_800)],
      requests: [{ productId: "a", quantity: 2, mode: "add" }],
    });
    expect(proposal.totals.subtotalFils).toBe(23_600);
    expect(proposal.meetsMinimum).toBe(false);
    expect(proposal.shortfallFils).toBe(6_400);
  });

  it("draws the line exactly at the minimum", () => {
    const at = (fils: number) =>
      proposeCart({
        deviceCart: [],
        known: [product("a", fils)],
        requests: [{ productId: "a", quantity: 1, mode: "add" }],
      });
    expect(at(29_999).meetsMinimum).toBe(false);
    expect(at(29_999).shortfallFils).toBe(1);
    expect(at(30_000).meetsMinimum).toBe(true);
    expect(at(30_000).shortfallFils).toBe(0);
  });

  it("measures the whole cart, not only what was just added", () => {
    const proposal = proposeCart({
      deviceCart: [{ productId: "a", quantity: 2 }],
      known: [product("a", 10_000), product("b", 10_000)],
      requests: [{ productId: "b", quantity: 1, mode: "add" }],
    });
    expect(proposal.totals.subtotalFils).toBe(30_000);
    expect(proposal.meetsMinimum).toBe(true);
  });
});

describe("proposeCart: what it will and will not touch", () => {
  it("leaves out a product the server has not resolved for this client", () => {
    const proposal = proposeCart({
      deviceCart: [],
      known: [product("a", 1_000)],
      requests: [
        { productId: "a", quantity: 1, mode: "add" },
        { productId: "someone-elses", quantity: 1, mode: "add" },
      ],
    });
    expect(proposal.lines.map((line) => line.product.productId)).toEqual(["a"]);
    expect(proposal.unavailable).toEqual([{ productId: "someone-elses" }]);
  });

  it("raises a product already in the cart without it being searched for", () => {
    const proposal = proposeCart({
      deviceCart: [{ productId: "a", quantity: 2 }],
      known: [product("a", 1_000)],
      requests: [{ productId: "a", quantity: 3, mode: "add" }],
    });
    expect(proposal.lines[0]).toMatchObject({ quantity: 5 });
  });

  it("does not list a cart line it was not asked about, and still counts it", () => {
    const proposal = proposeCart({
      deviceCart: [{ productId: "a", quantity: 3 }],
      known: [product("a", 1_000), product("b", 2_000)],
      requests: [{ productId: "b", quantity: 1, mode: "add" }],
    });
    expect(proposal.lines.map((line) => line.product.productId)).toEqual(["b"]);
    expect(proposal.totals.subtotalFils).toBe(5_000);
  });

  it("flags a cart line that can no longer be ordered and leaves it out of the totals", () => {
    const proposal = proposeCart({
      deviceCart: [
        { productId: "gone", quantity: 10 },
        { productId: "a", quantity: 1 },
      ],
      known: [product("a", 1_000)],
      requests: [],
    });
    expect(proposal.unavailable).toEqual([{ productId: "gone" }]);
    expect(proposal.totals.subtotalFils).toBe(1_000);
    expect(proposal.lines).toEqual([]);
  });

  it("never lowers a line the cart already holds", () => {
    const proposal = proposeCart({
      deviceCart: [{ productId: "a", quantity: 8 }],
      known: [product("a", 1_000)],
      requests: [{ productId: "a", quantity: 3, mode: "atLeast" }],
    });
    // Eight is already at least three, so there is nothing to set.
    expect(proposal.lines).toEqual([]);
    expect(proposal.totals.subtotalFils).toBe(8_000);
  });

  it("adds two requests for the same product together", () => {
    const proposal = proposeCart({
      deviceCart: [],
      known: [product("a", 1_000)],
      requests: [
        { productId: "a", quantity: 2, mode: "add" },
        { productId: "a", quantity: 3, mode: "add" },
      ],
    });
    expect(proposal.lines).toHaveLength(1);
    expect(proposal.lines[0]).toMatchObject({ quantity: 5 });
  });
});

describe("proposeCart: quantities it will not act on", () => {
  // The quantity in a request is chosen by a language model. Anything that is
  // not a whole number of at least one is not a request to add something.
  it.each([-3, 0, 2.5, Number.NaN])("ignores a request for %s", (quantity) => {
    const proposal = proposeCart({
      deviceCart: [{ productId: "a", quantity: 5 }],
      known: [product("a", 1_000), product("b", 1_000)],
      requests: [
        { productId: "a", quantity, mode: "add" },
        { productId: "b", quantity, mode: "atLeast" },
      ],
    });
    expect(proposal.lines).toEqual([]);
    expect(proposal.totals.subtotalFils).toBe(5_000);
  });
});

describe("proposeCart: a cart line below today's minimum", () => {
  it("raises it and says so, because placing the order would refuse it", () => {
    // The phone holds 2 from before Acme raised the minimum to 6, and the
    // client asks for something unrelated.
    const proposal = proposeCart({
      deviceCart: [{ productId: "a", quantity: 2 }],
      known: [product("a", 10_000, 6), product("b", 1_000)],
      requests: [{ productId: "b", quantity: 1, mode: "add" }],
    });
    expect(proposal.lines).toContainEqual({
      product: product("a", 10_000, 6),
      quantity: 6,
      raisedFrom: 2,
    });
    expect(proposal.totals.subtotalFils).toBe(61_000);
  });
});

describe("reorderRequests: a product on two lines of one order", () => {
  it("asks for the sum, not the larger of the two", () => {
    const { requests } = reorderRequests(
      [
        { productId: "a", name: "Whole Chicken", quantity: 5 },
        { productId: "a", name: "Whole Chicken", quantity: 3 },
      ],
      [product("a", 1_000)],
    );
    expect(requests).toEqual([{ productId: "a", quantity: 8, mode: "atLeast" }]);
  });
});

describe("reorderRequests", () => {
  const lines = [
    { productId: "a", name: "Whole Chicken", quantity: 5 },
    { productId: "old", name: "Chicken Wings", quantity: 2 },
    { productId: "", name: "Discontinued Sauce", quantity: 1 },
  ];

  it("asks for what the order held, for the items still on the range", () => {
    const { requests } = reorderRequests(lines, [product("a", 9_999)]);
    expect(requests).toEqual([{ productId: "a", quantity: 5, mode: "atLeast" }]);
  });

  it("names what can no longer be ordered by the name frozen on the order", () => {
    const { unavailable } = reorderRequests(lines, [product("a", 9_999)]);
    expect(unavailable).toEqual([
      { productId: "old", name: "Chicken Wings" },
      { name: "Discontinued Sauce" },
    ]);
  });

  it("prices the reorder at today's price, not the price on the old order", () => {
    const { requests } = reorderRequests(lines, [product("a", 12_000)]);
    const proposal = proposeCart({
      deviceCart: [],
      known: [product("a", 12_000)],
      requests,
    });
    expect(proposal.totals.subtotalFils).toBe(60_000);
  });
});

describe("usualRequests", () => {
  const order = (...lines: [string, number][]) =>
    lines.map(([productId, quantity]) => ({
      productId,
      name: `Product ${productId}`,
      quantity,
    }));

  it("is the items in at least two of the last five orders, at the latest quantity", () => {
    const result = usualRequests(
      [
        order(["a", 4], ["b", 1]),
        order(["a", 2], ["c", 9]),
        order(["c", 3]),
      ],
      [product("a", 1_000), product("b", 1_000), product("c", 1_000)],
    );
    expect(result).toEqual({
      requests: [
        { productId: "a", quantity: 4, mode: "atLeast" },
        { productId: "c", quantity: 9, mode: "atLeast" },
      ],
      unavailable: [],
    });
  });

  it("looks no further back than five orders", () => {
    const result = usualRequests(
      [
        order(["a", 1]),
        order(["b", 1]),
        order(["b", 1]),
        order(["b", 1]),
        order(["b", 1]),
        order(["a", 1]),
      ],
      [product("a", 1_000), product("b", 1_000)],
    );
    expect(result?.requests.map((request) => request.productId)).toEqual(["b"]);
  });

  it("adds up a product that sits on two lines of the newest order", () => {
    const result = usualRequests(
      [order(["a", 5], ["a", 3]), order(["a", 1])],
      [product("a", 1_000)],
    );
    expect(result?.requests).toEqual([
      { productId: "a", quantity: 8, mode: "atLeast" },
    ]);
  });

  it("has nothing to say with fewer than two orders", () => {
    expect(usualRequests([order(["a", 1])], [product("a", 1_000)])).toBeNull();
    expect(usualRequests([], [])).toBeNull();
  });
});
