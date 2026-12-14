import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  SCOPE_CLASSIFICATION,
  scopedPrisma,
} from "../src/common/scope/scoped-prisma.js";
import { prisma } from "./prisma-test-client.js";

/**
 * "One client can never see another client's anything."
 *
 * This is the product's hardest guarantee and we enforce it in the
 * application layer rather than with row-level security, so these tests are
 * the thing standing between that decision and a privacy leak.
 *
 * The seeded database has two clients with very different data — 195 vs 59
 * approved lines, 4 vs 2 orders — which makes a scope failure obvious.
 */
let cpkId = "";
let sfbId = "";

beforeAll(async () => {
  const cpk = await prisma.client.findUniqueOrThrow({
    where: { code: "TST-B-0001" },
  });
  const sfb = await prisma.client.findUniqueOrThrow({
    where: { code: "TST-B-0002" },
  });
  cpkId = cpk.id;
  sfbId = sfb.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

const asCpk = () => scopedPrisma(prisma, { kind: "client", clientId: cpkId });
const asSfb = () => scopedPrisma(prisma, { kind: "client", clientId: sfbId });

describe("client-owned reads are scoped", () => {
  it("orders: a client sees only their own", async () => {
    const mine = await asCpk().order.findMany({ select: { clientId: true } });
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((order) => order.clientId === cpkId)).toBe(true);

    const theirs = await asSfb().order.findMany({ select: { clientId: true } });
    expect(theirs.every((order) => order.clientId === sfbId)).toBe(true);

    // And the two sets together are the whole table — nothing is hidden from
    // both, which would be a different bug.
    const total = await prisma.order.count();
    expect(mine.length + theirs.length).toBe(total);
  });

  it("the client row itself, which carries the credit limit, is scoped", async () => {
    // GET /me/profile is a findFirst on the scoped client model and nothing
    // more, so this is the whole guarantee that one client cannot read
    // another's terms (decision log, 27 Nov 2026 D7).
    const mine = await asCpk().client.findFirst({
      select: { id: true, creditLimitFils: true },
    });
    const theirs = await asSfb().client.findFirst({
      select: { id: true, creditLimitFils: true },
    });

    expect(mine?.id).toBe(cpkId);
    expect(theirs?.id).toBe(sfbId);
    expect(mine?.creditLimitFils).toBe(2_500_000);
    expect(theirs?.creditLimitFils).toBe(1_000_000);
    expect(await asCpk().client.count()).toBe(1);
  });

  it("addresses, approved range and history are scoped too", async () => {
    const scoped = asCpk();

    const addresses = await scoped.address.findMany({ select: { clientId: true } });
    expect(addresses.every((row) => row.clientId === cpkId)).toBe(true);

    const approved = await scoped.approvedProduct.findMany({
      select: { clientId: true },
    });
    expect(approved.length).toBe(195);
    expect(approved.every((row) => row.clientId === cpkId)).toBe(true);

    // Reached through a relation rather than a column.
    const lines = await scoped.orderLine.findMany({
      select: { order: { select: { clientId: true } } },
    });
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((line) => line.order.clientId === cpkId)).toBe(true);

    const events = await scoped.orderEvent.findMany({
      select: { order: { select: { clientId: true } } },
    });
    expect(events.every((event) => event.order.clientId === cpkId)).toBe(true);

    const versions = await scoped.addressVersion.findMany({
      select: { address: { select: { clientId: true } } },
    });
    expect(versions.every((row) => row.address.clientId === cpkId)).toBe(true);
  });

  it("the client model returns only the caller", async () => {
    const rows = await asCpk().client.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe(cpkId);
  });

  it("counts and aggregates are scoped, not just findMany", async () => {
    const scoped = asCpk();

    expect(await scoped.order.count()).toBeLessThan(await prisma.order.count());
    expect(await scoped.approvedProduct.count()).toBe(195);

    const grouped = await scoped.order.groupBy({
      by: ["status"],
      _count: true,
    });
    const counted = grouped.reduce((sum, row) => sum + row._count, 0);
    expect(counted).toBe(await scoped.order.count());
  });
});

describe("the scope cannot be widened", () => {
  it("ignores a caller's attempt to ask for another client", async () => {
    // The filter is merged with AND, so this narrows to nothing rather than
    // returning Saltwater Fish Bar's orders. This is the test that catches a where-replacing
    // bug, which is the most likely way to break this extension.
    const rows = await asCpk().order.findMany({
      where: { clientId: sfbId },
    });
    expect(rows).toEqual([]);
  });

  it("ignores an OR that would otherwise widen", async () => {
    const rows = await asCpk().order.findMany({
      where: { OR: [{ clientId: sfbId }] },
    });
    expect(rows).toEqual([]);
  });

  it("cannot reach another client's row by id", async () => {
    const sfbOrder = await prisma.order.findFirstOrThrow({
      where: { clientId: sfbId },
    });

    const found = await asCpk().order.findFirst({
      where: { id: sfbOrder.id },
    });
    expect(found).toBeNull();
  });
});

describe("the scope fails closed", () => {
  it("refuses staff-only models", async () => {
    await expect(asCpk().staff.findMany()).rejects.toThrow(/staff-only/i);
  });

  it("refuses every write", async () => {
    // Client scope is read-only in this phase. When the cart arrives, writes
    // get added deliberately rather than by loosening the default.
    await expect(
      asCpk().order.updateMany({ where: {}, data: { soNumber: "AC-G-LSO/00001" } }),
    ).rejects.toThrow(/read-only/i);

    await expect(
      asCpk().address.deleteMany({ where: {} }),
    ).rejects.toThrow(/read-only/i);
  });

  it("refuses findUnique, because a scope filter cannot be merged into it", async () => {
    await expect(
      asCpk().order.findUnique({ where: { reference: "AC-841205" } }),
    ).rejects.toThrow(/findFirst/);
  });

  it("allows the catalogue to be read, since the approved range is the gate", async () => {
    const products = await asCpk().product.findMany({ take: 5 });
    expect(products.length).toBe(5);
  });
  it("lets every client read Acme's contact details and none change them", async () => {
    // The same details for every client (decision log, 11 Dec 2026 D1).
    const mine = await asCpk().contactPoint.findMany({ orderBy: { position: "asc" } });
    const theirs = await asSfb().contactPoint.findMany({ orderBy: { position: "asc" } });
    expect(mine.length).toBeGreaterThan(0);
    expect(theirs).toEqual(mine);

    await expect(asCpk().contactPoint.deleteMany({})).rejects.toThrow(/read-only/i);
    await expect(
      asCpk().acmeContact.updateMany({ where: {}, data: { heading: "Changed" } }),
    ).rejects.toThrow(/read-only/i);
  });
});

describe("the classification is exhaustive", () => {
  /**
   * The load-bearing test for choosing application-layer isolation over RLS.
   *
   * RLS makes a forgotten model safe by default; a helper makes it unsafe. So
   * this reads the Prisma schema and fails if any model that can reach a
   * client is missing from the classification. Adding a table without
   * classifying it breaks the build rather than leaking data.
   */
  const schema = readFileSync(
    path.resolve(import.meta.dirname, "../prisma/schema.prisma"),
    "utf8",
  );

  function modelsInSchema(): { name: string; body: string }[] {
    const models: { name: string; body: string }[] = [];
    const pattern = /^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(schema)) !== null) {
      models.push({ name: match[1] ?? "", body: match[2] ?? "" });
    }
    return models;
  }

  it("classifies every model in the schema", () => {
    const classified = new Set<string>([
      ...SCOPE_CLASSIFICATION.owned,
      ...SCOPE_CLASSIFICATION.readable,
      ...SCOPE_CLASSIFICATION.staffOnly,
    ]);

    const models = modelsInSchema();
    expect(models.length).toBeGreaterThan(0);

    const unclassified = models
      .map((model) => model.name)
      .filter((name) => !classified.has(name));

    expect(
      unclassified,
      `Unclassified models. Add them to CLIENT_OWNED, CLIENT_READABLE or ` +
        `STAFF_ONLY in src/common/scope/scoped-prisma.ts`,
    ).toEqual([]);
  });

  it("treats every model that can reach a client as client-owned", () => {
    const owned = new Set<string>(SCOPE_CLASSIFICATION.owned);

    // A model is client-reachable if it has a clientId field, is the Client
    // itself, or relates to something that is.
    const reachable = modelsInSchema()
      .filter(
        (model) =>
          model.name === "Client" ||
          /^\s*clientId\s/m.test(model.body) ||
          /^\s*(order|address)\s+\w+\s/m.test(model.body),
      )
      .map((model) => model.name);

    expect(reachable.length).toBeGreaterThan(0);

    const missing = reachable.filter((name) => !owned.has(name));
    expect(
      missing,
      `These models can reach a client but are not scoped. Add them to ` +
        `CLIENT_OWNED in src/common/scope/scoped-prisma.ts`,
    ).toEqual([]);
  });
});
