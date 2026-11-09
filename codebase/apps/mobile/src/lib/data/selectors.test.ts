import { describe, expect, it } from "vitest";
import {
  MOV_FILS,
  meetsMinimumOrderValue,
  orderTotals,
  shortfallToMinimumFils,
} from "@app/contracts";
import { formatAed } from "../format";
import { APPROVED_PRODUCTS } from "./fixtures/products.generated";
import { DEMO_CART, DEMO_CART_BELOW_MOV } from "./fixtures/cart";
import { ORDERS } from "./fixtures/orders";
import {
  categories,
  categoryLead,
  divisions,
  filterProducts,
  sections,
} from "./selectors";

const cartLines = (lines: typeof DEMO_CART) =>
  lines.map((l) => ({
    quantity: l.quantity,
    unitPriceFils: l.product.clientPriceFils,
  }));

/**
 * These pin the numbers the specification itself documents.
 *
 * The screens are static this phase, so a fixture drifting away from the
 * spec's worked examples is invisible — the UI still renders, just with
 * different numbers than the document it is reviewed against. These tests are
 * what make that drift fail loudly.
 */
describe("the demo cart matches the spec's floating order bar", () => {
  it("reads exactly AED 1,843.80 · 12 items", () => {
    const totals = orderTotals(cartLines(DEMO_CART));
    const items = DEMO_CART.reduce((n, l) => n + l.quantity, 0);

    expect(formatAed(totals.totalFils)).toBe("AED 1,843.80");
    expect(items).toBe(12);
  });

  it("computes VAT once on the subtotal, not per line", () => {
    const totals = orderTotals(cartLines(DEMO_CART));

    expect(totals.subtotalFils).toBe(175_600);
    expect(totals.vatFils).toBe(8_780);
    expect(totals.totalFils).toBe(184_380);
  });

  it("respects every MOQ it includes", () => {
    for (const line of DEMO_CART) {
      if (line.product.moq) {
        expect(line.quantity).toBeGreaterThanOrEqual(line.product.moq);
      }
    }
  });

  it("clears the minimum order value", () => {
    expect(meetsMinimumOrderValue(orderTotals(cartLines(DEMO_CART)))).toBe(true);
  });
});

describe("the below-minimum cart", () => {
  it("falls short, and the shortfall formats as the Cart's copy", () => {
    const totals = orderTotals(cartLines(DEMO_CART_BELOW_MOV));

    expect(meetsMinimumOrderValue(totals)).toBe(false);
    expect(shortfallToMinimumFils(totals)).toBe(MOV_FILS - totals.subtotalFils);
    expect(formatAed(shortfallToMinimumFils(totals))).toBe("AED 236.00");
  });
});

describe("the approved range matches the spec's Shop examples", () => {
  it("documents the product card with PC-BRB at AED 172.00 per carton", () => {
    const product = APPROVED_PRODUCTS.find((p) => p.code === "PC-BRB");

    expect(product).toBeDefined();
    expect(product?.name).toBe("Chicken Breast Skinless Boneless");
    expect(product?.packing).toBe("10 x 1kg / carton");
    expect(product?.unit).toBe("carton");
    expect(formatAed(product!.clientPriceFils)).toBe("AED 172.00");
    expect(product?.tag).toBe("Best seller");
  });

  it("documents the category tile as Poultry & Chicken with 9 items", () => {
    const poultry = categories(APPROVED_PRODUCTS).find(
      (c) => c.name === "Poultry & Chicken",
    );

    expect(poultry?.count).toBe(9);
  });

  it("has two divisions, per decision D1", () => {
    expect(divisions(APPROVED_PRODUCTS).map((d) => d.name)).toEqual([
      "Acme Frozen",
      "Acme Gourmet",
    ]);
  });

  it("holds enough products to review the long list", () => {
    // The look-and-feel checklist asks for the UI to be checked at "200 items".
    expect(APPROVED_PRODUCTS.length).toBeGreaterThan(200);
  });

  it("includes a name long enough to test the two-line clamp", () => {
    const longest = Math.max(...APPROVED_PRODUCTS.map((p) => p.name.length));
    expect(longest).toBeGreaterThan(40);
  });
});

describe("search matches name, code or brand", () => {
  it("finds by name", () => {
    expect(
      filterProducts(APPROVED_PRODUCTS, { query: "mozzarella" }).length,
    ).toBeGreaterThan(0);
  });

  it("finds by product code", () => {
    const hits = filterProducts(APPROVED_PRODUCTS, { query: "pc-brb" });
    expect(hits).toHaveLength(1);
    expect(hits[0]?.code).toBe("PC-BRB");
  });

  it("finds by brand", () => {
    expect(
      filterProducts(APPROVED_PRODUCTS, { query: "pantry" }).length,
    ).toBeGreaterThan(0);
  });

  it("returns nothing for the spec's zero-results example", () => {
    expect(filterProducts(APPROVED_PRODUCTS, { query: "salmon tartare" })).toEqual(
      [],
    );
  });
});

describe("grouping", () => {
  it("chunks the full range into category sections", () => {
    const grouped = sections(APPROVED_PRODUCTS, true);

    expect(grouped.length).toBeGreaterThan(20);
    // Every product lands in exactly one section.
    expect(grouped.reduce((n, s) => n + s.data.length, 0)).toBe(
      APPROVED_PRODUCTS.length,
    );
    // Biggest section first, so the range opens with what they buy most.
    expect(grouped[0]!.data.length).toBeGreaterThanOrEqual(
      grouped[1]!.data.length,
    );
  });

  it("collapses to one unnamed section once a filter is applied", () => {
    const flat = sections(APPROVED_PRODUCTS.slice(0, 5), false);

    expect(flat).toHaveLength(1);
    expect(flat[0]?.category).toBe("");
  });

  it("gives every category a lead product for its tile", () => {
    for (const { name } of categories(APPROVED_PRODUCTS)) {
      expect(categoryLead(APPROVED_PRODUCTS, name)).toBeDefined();
    }
  });
});

describe("the order fixtures", () => {
  it("covers all four statuses, so the timeline is reviewable", () => {
    // Coverage, not a sequence. The point is that no step of the timeline is
    // unreachable in dev mode; asserting the exact list made adding a fixture
    // for any other reviewable state fail this for no reason.
    expect(new Set(ORDERS.map((o) => o.status))).toEqual(
      new Set(["placed", "acknowledged", "dispatched", "delivered"]),
    );
  });

  it("includes an order Acme could not fill, so the change notice is reviewable", () => {
    const revised = ORDERS.filter((order) =>
      order.history.some((event) => event.kind === "revised"),
    );

    expect(revised).toHaveLength(1);

    const revision = revised[0]?.history.find((e) => e.kind === "revised")
      ?.revision;

    expect(revision?.lines.map((line) => line.change)).toEqual([
      "reduced",
      "withdrawn",
    ]);
    // A revision can only reduce, so the total can only fall.
    expect(revision!.totalFilsAfter).toBeLessThan(revision!.totalFilsBefore);
  });

  it("drops a withdrawn line from the order rather than keeping it at zero", () => {
    const revised = ORDERS.find((order) =>
      order.history.some((event) => event.kind === "revised"),
    );
    const withdrawn = revised?.history
      .find((e) => e.kind === "revised")
      ?.revision?.lines.find((line) => line.change === "withdrawn");

    expect(withdrawn).toBeDefined();
    expect(revised?.lines.map((line) => line.code)).not.toContain(
      withdrawn?.code,
    );
  });

  it("uses the reference the spec quotes", () => {
    expect(ORDERS[0]?.reference).toBe("AC-841205");
  });

  it("records a history entry for each step reached", () => {
    for (const order of ORDERS) {
      const expected =
        ["placed", "acknowledged", "dispatched", "delivered"].indexOf(
          order.status,
        ) + 1;
      expect(order.history).toHaveLength(expected);
    }
  });

  it("carries an SO number from acknowledgement onwards, and never before", () => {
    for (const order of ORDERS) {
      if (order.status === "placed") expect(order.soNumber).toBeUndefined();
      else expect(order.soNumber).toMatch(/^SO-\d{5}$/);
    }
  });
});
