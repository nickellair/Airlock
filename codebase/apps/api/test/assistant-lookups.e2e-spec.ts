import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AssistantLookups } from "../src/assistant/lookups/assistant-lookups.js";
import { scopedPrisma } from "../src/common/scope/scoped-prisma.js";
import { prisma } from "./prisma-test-client.js";

/**
 * What the Acme Assistant is able to look up, and for whom.
 *
 * The language model never touches the database. It can only ask for one of
 * these lookups, and each runs on the client-scoped Prisma client, so the
 * answer to "can the assistant be talked into showing another client's data"
 * is settled here and not in a prompt.
 *
 * The seeded pair is the same one scope.e2e-spec.ts uses: TST-B-0001 with 195
 * approved lines and TST-B-0002 with 59. PANTRY AJWAN SEED 1KG is on the first
 * client's range and not the second's.
 */
let cpkId = "";
let sfbId = "";

beforeAll(async () => {
  cpkId = (await prisma.client.findUniqueOrThrow({ where: { code: "TST-B-0001" } })).id;
  sfbId = (await prisma.client.findUniqueOrThrow({ where: { code: "TST-B-0002" } })).id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

const as = (clientId: string) =>
  new AssistantLookups(scopedPrisma(prisma, { kind: "client", clientId }));

describe("product search", () => {
  it("finds a product on the client's own range", async () => {
    const [group] = await as(cpkId).searchProducts(["ajwan"]);
    expect(group?.products.map((p) => p.code)).toContain("PNS0001");
  });

  it("returns nothing for a product only another client holds", async () => {
    const [group] = await as(sfbId).searchProducts(["ajwan"]);
    expect(group).toEqual({ query: "ajwan", products: [], more: false, exact: false });
  });

  it("matches on name, on code and on brand, whatever the case", async () => {
    const lookups = as(sfbId);
    const [byName, byCode, byBrand] = await lookups.searchProducts([
      "almond powder",
      "pns0003",
      "everest",
    ]);
    expect(byName?.products.map((p) => p.code)).toContain("PNS0003");
    expect(byCode?.products.map((p) => p.code)).toEqual(["PNS0003"]);
    expect(byBrand?.products.map((p) => p.code)).toContain("PNS0003");
  });

  it("matches a category word that appears in no product name", async () => {
    // "Do you have anything canned?" is a question about a category.
    const [group] = await as(sfbId).searchProducts(["canned"]);
    expect(group?.products.length).toBeGreaterThan(0);
    expect(group?.products.every((p) => p.category === "Canned")).toBe(true);
    expect(
      group?.products.some((p) => !p.name.toLowerCase().includes("canned")),
    ).toBe(true);
  });

  it("matches words given in a different order from the name", async () => {
    const [group] = await as(sfbId).searchProducts(["powder almond pantry"]);
    expect(group?.products.map((p) => p.code)).toContain("PNS0003");
  });

  it("answers several queries in one call, one group each", async () => {
    const groups = await as(sfbId).searchProducts(["rice", "capers", "zzzz"]);
    expect(groups.map((g) => g.query)).toEqual(["rice", "capers", "zzzz"]);
    expect(groups[0]?.products.length).toBeGreaterThan(0);
    expect(groups[1]?.products.map((p) => p.code)).toContain("JHP0012");
    expect(groups[2]?.products).toEqual([]);
  });

  it("reads a query the way a person writes one, punctuation and all", async () => {
    const [list, question] = await as(sfbId).searchProducts([
      "capers, rice",
      "anything canned?",
    ]);
    // Nothing is both capers and rice, so nothing matches exactly, and the
    // closest products are the capers and the rice. The comma must not be
    // what stops "capers" matching.
    expect(list?.exact).toBe(false);
    expect(list?.products.map((p) => p.code)).toContain("JHP0012");
    expect(question?.products.length).toBeGreaterThan(0);
    expect(question?.products.every((p) => p.category === "Canned")).toBe(true);

    const [capers] = await as(sfbId).searchProducts(["capers,"]);
    expect(capers?.products.map((p) => p.code)).toContain("JHP0012");
  });

  it("finds a product by a plural and by another word for it", async () => {
    // Acme's names say ATTA and MAIDA where a client says flour.
    const [flours] = await as(cpkId).searchProducts(["flours"]);
    expect(flours?.exact).toBe(true);
    expect(flours?.products.map((p) => p.name)).toContain("PILLSBURY CHAKKI FRESH ATTA 10KG");
  });

  it("falls back to the closest products when none matches every word", async () => {
    const [group] = await as(sfbId).searchProducts(["premium basmati rice"]);
    expect(group?.exact).toBe(false);
    expect(group?.products.map((p) => p.name)).toContain("AL REMI BASMATI RICE");
    // Matching basmati and rice ranks above matching rice alone.
    expect(group?.products[0]?.name).toContain("BASMATI RICE");
  });

  it("finds nothing close on the range for a product only another client holds", async () => {
    const [group] = await as(sfbId).searchProducts(["ajwan seed"]);
    expect(group).toEqual({ query: "ajwan seed", products: [], more: false, exact: false });
  });

  it("does not offer products as close on a size alone", async () => {
    const [group] = await as(sfbId).searchProducts(["wagyu 1kg"]);
    expect(group?.products).toEqual([]);
  });

  it("gives the client's own price", async () => {
    const [group] = await as(sfbId).searchProducts(["PNS0003"]);
    expect(group?.products[0]?.clientPriceFils).toBe(3_300);
  });

  it("hides a product Acme has made inactive, as placing an order would refuse it", async () => {
    const product = await prisma.product.findUniqueOrThrow({
      where: { code: "PNS0003" },
    });
    await prisma.product.update({
      where: { id: product.id },
      data: { status: "inactive" },
    });

    try {
      const lookups = as(sfbId);
      const [group] = await lookups.searchProducts(["PNS0003"]);
      expect(group?.products).toEqual([]);
      expect(await lookups.productsById([product.id])).toEqual([]);
    } finally {
      await prisma.product.update({
        where: { id: product.id },
        data: { status: "active" },
      });
    }
  });
});

describe("browsing", () => {
  it("lists the categories of the client's own range only", async () => {
    const categories = await as(sfbId).categories();
    expect(categories).toContain("Canned");
    expect(categories).toEqual([...categories].sort((a, b) => a.localeCompare(b)));
    // Mexican Food is on Copper Pot Kitchen's range and not on this one.
    expect(await as(cpkId).categories()).toContain("Mexican Food");
    expect(categories).not.toContain("Mexican Food");
  });

  it("returns a category's products from the client's word for it", async () => {
    const { products } = await as(sfbId).productsInCategory("canned");
    expect(products.length).toBeGreaterThan(0);
    expect(products.every((p) => p.category.toLowerCase().includes("canned"))).toBe(true);
  });

  it("returns nothing for a category only another client has", async () => {
    expect(await as(sfbId).productsInCategory("mexican")).toEqual({ products: [], more: false });
  });
});

describe("products by id", () => {
  it("resolves ids on the client's range and drops the rest", async () => {
    const mine = await prisma.product.findUniqueOrThrow({ where: { code: "PNS0003" } });
    const theirs = await prisma.product.findUniqueOrThrow({ where: { code: "PNS0001" } });

    const rows = await as(sfbId).productsById([mine.id, theirs.id, "no-such-id"]);
    expect(rows.map((p) => p.code)).toEqual(["PNS0003"]);
  });
});

describe("orders", () => {
  it("lists only the client's own, newest first", async () => {
    const orders = await as(sfbId).orders();
    expect(orders.map((o) => o.order.reference)).toEqual(["AC-841108", "AC-840845"]);
  });

  it("reads one order with its status, SO number and totals", async () => {
    const found = await as(sfbId).order("AC-840845");
    expect(found?.order.status).toBe("delivered");
    expect(found?.order.soNumber).toBe("AC-G-ESO/55702");
    expect(found?.order.totals.subtotalFils).toBeGreaterThan(0);
    expect(found?.revision).toBeUndefined();
  });

  it("finds an order however its reference was typed", async () => {
    const lookups = as(sfbId);
    for (const typed of ["ac-840845", "840845", " Acme 840845 ", "order AC-840845"]) {
      expect((await lookups.order(typed))?.order.reference).toBe("AC-840845");
    }
  });

  it("answers another client's reference exactly as it answers one that does not exist", async () => {
    const lookups = as(sfbId);
    expect(await lookups.order("AC-841205")).toBeNull();
    expect(await lookups.order("AC-000000")).toBeNull();
  });
});

describe("addresses and account", () => {
  it("lists only the client's own addresses", async () => {
    const mine = await as(sfbId).addresses();
    const expected = await prisma.address.count({
      where: { clientId: sfbId, removedAt: null },
    });
    expect(mine.length).toBe(expected);
    expect(mine.length).toBeGreaterThan(0);
  });

  it("gives the payment terms and the account manager's name", async () => {
    expect(await as(sfbId).account()).toEqual({
      paymentTerms: "30 days from invoice",
      accountManagerName: "Acme Admin",
      // The pilot fixture's limit (decision log, 27 Nov 2026 D7).
      creditLimitFils: 1_000_000,
    });
  });

  it("leaves the account manager out when none is assigned", async () => {
    const before = await prisma.client.findUniqueOrThrow({ where: { id: sfbId } });
    await prisma.client.update({
      where: { id: sfbId },
      data: { accountManagerId: null },
    });

    try {
      expect(await as(sfbId).account()).toEqual({
        paymentTerms: "30 days from invoice",
        creditLimitFils: 1_000_000,
      });
    } finally {
      await prisma.client.update({
        where: { id: sfbId },
        data: { accountManagerId: before.accountManagerId },
      });
    }
  });
});
