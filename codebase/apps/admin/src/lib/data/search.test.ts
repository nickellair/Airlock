import { describe, expect, it } from "vitest";
import { searchEverything } from "./search";

/**
 * The palette searches the four things the spec lists: pages, clients, orders
 * and products. What it must *not* search is invoice numbers — decision D6
 * removed those from the product entirely.
 */
describe("searchEverything", () => {
  it("offers the pages when nothing is typed", async () => {
    const results = await searchEverything("");

    expect(results.length).toBeGreaterThan(0);
    expect(new Set(results.map((result) => result.group))).toEqual(
      new Set(["Pages"]),
    );
  });

  it("finds a client by name and by client code", async () => {
    const byName = await searchEverything("barbecue");
    const byCode = await searchEverything("C-CPK");

    for (const results of [byName, byCode]) {
      expect(results.some((result) => result.group === "Clients")).toBe(true);
    }
    expect(byCode.at(0)?.href).toContain("/clients/");
  });

  it("finds an order by reference and by SO number", async () => {
    const byReference = await searchEverything("AC-841205");
    const bySo = await searchEverything("SO-55890");

    const order = byReference.find((result) => result.group === "Orders");
    expect(order?.href).toBe("/orders?order=AC-841205");
    expect(bySo.some((result) => result.group === "Orders")).toBe(true);
  });

  it("finds a product by name and by code", async () => {
    const results = await searchEverything("PANTRY");

    const product = results.find((result) => result.group === "Products");
    expect(product).toBeDefined();
    expect(product?.href).toContain("/products?product=");
  });

  it("does not search invoice numbers (decision D6)", async () => {
    const results = await searchEverything("INV-2026");
    expect(results.filter((result) => result.group === "Orders")).toEqual([]);
  });

  it("is case-insensitive", async () => {
    const lower = await searchEverything("barbecue");
    const upper = await searchEverything("BARBECUE");
    expect(upper.length).toBe(lower.length);
  });

  it("returns nothing for a query that matches nothing", async () => {
    expect(await searchEverything("zzzznothing")).toEqual([]);
  });

  it("caps each group so one kind cannot flood the list", async () => {
    // "A" matches a great many products; the palette must stay readable.
    const results = await searchEverything("a");
    const perGroup = new Map<string, number>();
    for (const result of results) {
      perGroup.set(result.group, (perGroup.get(result.group) ?? 0) + 1);
    }
    for (const count of perGroup.values()) {
      expect(count).toBeLessThanOrEqual(5);
    }
  });

  it("gives every result a title, subtitle and real href", async () => {
    for (const result of await searchEverything("cpk")) {
      expect(result.title).toBeTruthy();
      expect(result.subtitle).toBeTruthy();
      expect(result.href.startsWith("/")).toBe(true);
    }
  });
});
