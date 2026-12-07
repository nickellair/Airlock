import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PAGE_SIZE, orderTotals } from "@app/contracts";
import { ClientsRepository } from "../src/clients/clients.repository.js";
import { OrdersRepository } from "../src/orders/orders.repository.js";
import { ProductsRepository } from "../src/catalogue/products.repository.js";
import { readFixtures } from "../prisma/seed/fixtures.js";
import { prisma } from "./prisma-test-client.js";

/**
 * Do the database repositories return what the admin's mock returns?
 *
 * This is the real proof that the schema, the indexes and the aggregate
 * strategy actually serve the screens — a schema can be elegant and still not
 * answer the questions the UI asks.
 *
 * The expectations are derived from the fixture files rather than by importing
 * the admin's mock, because the API must not depend on another app. It is the
 * same proof: the mock is a thin layer over exactly these files.
 *
 * Ordering is compared by sorting both sides on a stable key. Postgres
 * collation and JavaScript's localeCompare do not agree on every string, and
 * that difference is not what these tests are about.
 */
const fixtures = readFixtures();

// The repositories take a Prisma client; the Nest container is not needed to
// test them, and skipping it keeps the failure messages about data.
const prismaAsService = prisma as unknown as never;
const products = new ProductsRepository(prismaAsService);
const clients = new ClientsRepository(prismaAsService);
const orders = new OrdersRepository(prismaAsService);

let cpkId = "";

beforeAll(async () => {
  const cpk = await prisma.client.findUniqueOrThrow({
    where: { code: "TST-B-0001" },
  });
  cpkId = cpk.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("listProducts", () => {
  it("returns the whole catalogue, paginated at 50", async () => {
    const page = await products.list({});

    expect(page.total).toBe(fixtures.products.length);
    expect(page.pageSize).toBe(PAGE_SIZE);
    expect(page.rows).toHaveLength(PAGE_SIZE);
    expect(page.page).toBe(1);
  });

  it("returns the same products the mock would, with the same fields", async () => {
    const page = await products.list({ page: 1 });
    const byCode = new Map(fixtures.products.map((p) => [p.code, p]));

    for (const row of page.rows) {
      const fixture = byCode.get(row.code);
      expect(fixture, `${row.code} is not in the fixtures`).toBeDefined();
      if (!fixture) continue;

      expect(row.name).toBe(fixture.name);
      expect(row.division).toBe(fixture.division);
      expect(row.category).toBe(fixture.category);
      expect(row.packing).toBe(fixture.packing);
      expect(row.unit).toBe(fixture.unit);
      expect(row.basePriceFils).toBe(fixture.basePriceFils);
      expect(row.imageUrl).toBe(fixture.imageUrl);
      expect(row.status).toBe(fixture.status);
    }
  });

  it("counts how many clients have each product approved", async () => {
    const page = await products.list({ page: 1 });

    for (const row of page.rows) {
      const expected = fixtures.approved.filter(
        (item) => item.productId === `P-${row.code}`,
      ).length;
      expect(row.clientCount, row.code).toBe(expected);
    }
  });

  it("filters by division, with counts matching the fixtures", async () => {
    const counts = await products.countByDivision();

    for (const entry of counts) {
      const expected = fixtures.products.filter(
        (product) => product.division === entry.division,
      ).length;
      expect(entry.count, entry.division).toBe(expected);

      const page = await products.list({ division: entry.division });
      expect(page.total).toBe(expected);
    }
  });

  it("filters by search over name and code", async () => {
    const page = await products.list({ q: "tuna" });
    const expected = fixtures.products.filter(
      (product) =>
        product.name.toLowerCase().includes("tuna") ||
        product.code.toLowerCase().includes("tuna"),
    ).length;

    expect(page.total).toBe(expected);
    expect(page.total).toBeGreaterThan(0);
  });

  it("lists distinct categories, matching the fixtures", async () => {
    const categories = await products.listCategories();
    const expected = [
      ...new Set(fixtures.products.map((product) => product.category)),
    ].sort();

    expect([...categories].sort()).toEqual(expected);
  });

  it("rolls up the catalogue snapshot per division", async () => {
    const snapshot = await products.snapshot();

    for (const entry of snapshot) {
      const inDivision = fixtures.products.filter(
        (product) => product.division === entry.division,
      );
      expect(entry.total, entry.division).toBe(inDivision.length);
      expect(entry.active, entry.division).toBe(
        inDivision.filter((product) => product.status === "active").length,
      );
    }
  });
});

describe("listClients", () => {
  it("returns each client with its approved and branch counts", async () => {
    const page = await clients.list({});

    expect(page.total).toBe(fixtures.clients.length);

    for (const row of page.rows) {
      const fixture = fixtures.clients.find(
        (client) => client.code === row.code,
      );
      expect(fixture, row.code).toBeDefined();
      if (!fixture) continue;

      expect(row.name).toBe(fixture.name);
      expect(row.email).toBe(fixture.email);
      expect(row.contactName).toBe(fixture.contactName);
      expect(row.status).toBe(fixture.status);
      expect(row.addressCount).toBe(fixture.addresses.length);
      expect(row.approvedCount).toBe(
        fixtures.approved.filter((item) => item.clientId === fixture.id).length,
      );
    }
  });

  it("filters by status and by search", async () => {
    expect((await clients.list({ status: "active" })).total).toBe(
      fixtures.clients.filter((client) => client.status === "active").length,
    );
    expect((await clients.list({ q: "barbecue" })).total).toBe(1);
    expect((await clients.list({ q: "TST-B-0002" })).total).toBe(1);
  });
});

describe("listApprovedProducts", () => {
  it("returns a client's whole range, paginated", async () => {
    const page = await clients.listApproved(cpkId, {});
    const expected = fixtures.approved.filter(
      (item) => item.clientId === "C-CPK-001",
    );

    expect(page.total).toBe(expected.length);
    expect(page.total).toBe(195);
    expect(page.rows).toHaveLength(PAGE_SIZE);
  });

  it("flags a custom price exactly when it differs from the base", async () => {
    const productsByCode = new Map(
      fixtures.products.map((product) => [product.code, product]),
    );
    const clientRows = await prisma.client.findMany({
      select: { id: true, code: true },
    });

    let customAcrossAllClients = 0;

    for (const client of clientRows) {
      // Walk every page so all 195 (or 59) rows are covered, not just 50.
      let page = 1;
      let seen = 0;
      let customForThisClient = 0;

      for (;;) {
        const result = await clients.listApproved(client.id, { page });
        if (result.rows.length === 0) break;

        for (const row of result.rows) {
          const product = productsByCode.get(row.code);
          expect(product, row.code).toBeDefined();
          if (!product) continue;

          expect(row.basePriceFils).toBe(product.basePriceFils);
          expect(row.isCustomPrice).toBe(
            row.clientPriceFils !== product.basePriceFils,
          );
          if (row.isCustomPrice) customForThisClient += 1;
        }

        seen += result.rows.length;
        if (seen >= result.total) break;
        page += 1;
      }

      // Fixture ids are keys within the files, not codes: find the client's
      // fixture by its code, then its approved rows by the fixture's id.
      const fixtureId = fixtures.clients.find((item) => item.code === client.code)?.id;
      const fixtureRows = fixtures.approved.filter(
        (item) => item.clientId === fixtureId,
      );
      expect(seen, client.code).toBe(fixtureRows.length);

      // Exact, derived from the fixtures: a per-client guess would be wrong,
      // because the generator takes each product's base price from whichever
      // client it saw first.
      const expectedCustom = fixtureRows.filter((item) => {
        const product = productsByCode.get(
          item.productId.replace(/^P-/, ""),
        );
        return product && item.clientPriceFils !== product.basePriceFils;
      }).length;

      expect(customForThisClient, client.code).toBe(expectedCustom);
      customAcrossAllClients += customForThisClient;
    }

    // Not a vacuous test: the dataset really does price some products
    // differently for different clients, which is the whole point of the
    // approved range. Derived rather than typed, because the number moves
    // whenever the fixtures do — but asserted to be non-zero, which is the
    // property that actually matters here.
    const expectedAcrossAllClients = fixtures.approved.filter((item) => {
      const product = productsByCode.get(item.productId.replace(/^P-/, ""));
      return product && item.clientPriceFils !== product.basePriceFils;
    }).length;

    expect(expectedAcrossAllClients).toBeGreaterThan(0);
    expect(customAcrossAllClients).toBe(expectedAcrossAllClients);
  });

  it("lists which clients can order a product", async () => {
    const product = await prisma.product.findFirstOrThrow({
      where: { approved: { some: {} } },
    });
    const access = await clients.listClientAccess(product.id);

    const expected = fixtures.approved.filter(
      (item) => item.productId === `P-${product.code}`,
    ).length;
    expect(access).toHaveLength(expected);
  });
});

describe("listOrders", () => {
  it("returns every order, newest first", async () => {
    const page = await orders.list({});

    expect(page.total).toBe(fixtures.orders.length);

    const dates = page.rows.map((row) => row.placedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("matches the mock's fields, including the computed total", async () => {
    const page = await orders.list({});

    for (const row of page.rows) {
      const fixture = fixtures.orders.find(
        (order) => order.reference === row.reference,
      );
      expect(fixture, row.reference).toBeDefined();
      if (!fixture) continue;

      expect(row.status).toBe(fixture.status);
      expect(row.soNumber).toBe(fixture.soNumber);
      expect(row.itemCount).toBe(fixture.lines.length);
      expect(row.branchLabel).toBe(fixture.address.label);
      // The mock computed this with orderTotals(); the database stores it.
      expect(row.estimatedTotalFils).toBe(orderTotals(fixture.lines).totalFils);
    }
  });

  it("filters by status and by client", async () => {
    for (const status of ["placed", "acknowledged", "delivered"] as const) {
      const page = await orders.list({ status });
      expect(page.total, status).toBe(
        fixtures.orders.filter((order) => order.status === status).length,
      );
    }

    const forCpk = await orders.list({ clientId: cpkId });
    expect(forCpk.total).toBe(
      fixtures.orders.filter((order) => order.clientId === "C-CPK-001").length,
    );
  });

  it("searches by reference, any of Acme's three numbers, and client name", async () => {
    expect((await orders.list({ q: "AC-841205" })).total).toBe(1);
    expect((await orders.list({ q: "SO-55890" })).total).toBe(1);
    expect((await orders.list({ q: "barbecue" })).total).toBe(
      fixtures.orders.filter((order) => order.clientId === "C-CPK-001").length,
    );

    // 27 Nov 2026: shipment and invoice numbers are searchable too.
    const delivered = fixtures.orders.find((order) => order.invoiceNumber);
    expect(delivered?.invoiceNumber).toBeTruthy();
    expect((await orders.list({ q: delivered!.invoiceNumber! })).rows[0]?.reference).toBe(
      delivered!.reference,
    );
    expect((await orders.list({ q: delivered!.shipmentNumber! })).rows[0]?.reference).toBe(
      delivered!.reference,
    );
  });

  it("counts by status, totalling every order", async () => {
    const counts = await orders.countByStatus();

    expect(counts.total).toBe(fixtures.orders.length);
    for (const [status, count] of Object.entries(counts.byStatus)) {
      expect(count, status).toBe(
        fixtures.orders.filter((order) => order.status === status).length,
      );
    }
  });

  it("counts the orders awaiting acknowledgement", async () => {
    expect(await orders.countAwaitingAcknowledgement()).toBe(
      fixtures.orders.filter((order) => order.status === "placed").length,
    );
  });
});

describe("getOrder", () => {
  it("rebuilds the full order, with the address from its frozen version", async () => {
    for (const fixture of fixtures.orders) {
      const order = await orders.get(fixture.reference);
      expect(order, fixture.reference).not.toBeNull();
      if (!order) continue;

      expect(order.status).toBe(fixture.status);
      expect(order.soNumber).toBe(fixture.soNumber);
      expect(order.placedAt).toBe(fixture.placedAt);
      expect(order.address.label).toBe(fixture.address.label);
      expect(order.address.line).toBe(fixture.address.line);
      expect(order.lines).toHaveLength(fixture.lines.length);

      order.lines.forEach((line, index) => {
        const expected = fixture.lines[index];
        expect(line.name).toBe(expected?.name);
        expect(line.quantity).toBe(expected?.quantity);
        expect(line.unitPriceFils).toBe(expected?.unitPriceFils);
        // Frozen beyond what the fixtures carry.
        expect(line.code).toBeTruthy();
      });

      expect(order.history).toHaveLength(fixture.history.length);
    }
  });

  it("returns null for a reference that does not exist", async () => {
    expect(await orders.get("AC-000000")).toBeNull();
  });
});
