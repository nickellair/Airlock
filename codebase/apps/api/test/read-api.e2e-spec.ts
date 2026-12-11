import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { readFixtures } from "../prisma/seed/fixtures.js";
import { startApp } from "./test-app.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Cardinalities come from the fixtures, never from a number typed here. The
 * catalogue is a union of Acme's October export and the original pilot sheet and
 * grows whenever either does; a literal would make every such change look like
 * a regression in a test that is really about paging and filtering.
 */
const fixtures = readFixtures();
const gourmetProducts = fixtures.products.filter(
  (product) => product.division === "Acme Gourmet",
).length;

/**
 * The staff read API, end to end against the seeded database.
 *
 * This is the first test that exercises the whole request path rather than a
 * repository in isolation: the stub StaffGuard, the zod pipe, the controllers
 * and the error filter. Run it with `pnpm test:e2e` after `pnpm db:reset`.
 */
describe("staff read API", () => {
  let app: INestApplication<App>;
  let http: App;

  beforeAll(async () => {
    // Not a test of authentication: see test-app.ts.
    ({ app, http } = await startApp());
  });

  afterAll(async () => {
    await app.close();
  });

  describe("GET /orders", () => {
    it("returns the order book newest first", async () => {
      const { body } = await request(http).get("/orders").expect(200);

      expect(body.total).toBe(6);
      expect(body.rows).toHaveLength(6);
      expect(body.page).toBe(1);

      const placedAt = body.rows.map((row: { placedAt: string }) => row.placedAt);
      const newestFirst = [...placedAt].sort((a, b) => b.localeCompare(a));
      expect(newestFirst).toEqual(placedAt);
    });

    it("filters by status", async () => {
      const { body } = await request(http).get("/orders?status=placed").expect(200);

      expect(body.rows.length).toBeGreaterThan(0);
      for (const row of body.rows) expect(row.status).toBe("placed");
    });

    /** The query schemas are lenient on purpose — see contracts/list-query.ts. */
    it("ignores a filter it does not understand rather than failing", async () => {
      const { body } = await request(http).get("/orders?status=banana&page=abc").expect(200);

      expect(body.total).toBe(6);
      expect(body.page).toBe(1);
    });

    it("counts every status for the filter chips", async () => {
      const { body } = await request(http).get("/orders/counts").expect(200);

      expect(body.total).toBe(6);
      expect(Object.keys(body.byStatus)).toEqual([
        "placed",
        "acknowledged",
        "delivered",
      ]);
      expect(body.awaitingAcknowledgement).toBe(body.byStatus.placed);
    });
  });

  describe("GET /orders/:reference", () => {
    it("returns one order with its frozen lines and address", async () => {
      const list = await request(http).get("/orders").expect(200);
      const reference = list.body.rows[0].reference;

      const { body } = await request(http).get(`/orders/${reference}`).expect(200);

      expect(body.reference).toBe(reference);
      expect(body.address.label).toBeTruthy();
      expect(body.history.length).toBeGreaterThan(0);

      // Every line is a frozen copy, not a join: the fields below are what the
      // order panel renders, and they must survive the product being
      // repriced or archived. Stored totals are checked in invariants.e2e.
      expect(body.lines.length).toBeGreaterThan(0);
      for (const line of body.lines) {
        expect(line).toMatchObject({
          code: expect.any(String),
          name: expect.any(String),
          packing: expect.any(String),
          unit: expect.any(String),
          quantity: expect.any(Number),
          unitPriceFils: expect.any(Number),
        });
      }
    });

    it("answers 404 in the shared error shape", async () => {
      const { body } = await request(http).get("/orders/AC-000000").expect(404);

      expect(body.error.code).toBe("not_found");
      expect(body.error.message).toContain("AC-000000");
    });
  });

  describe("GET /products", () => {
    it("pages the catalogue", async () => {
      const { body } = await request(http).get("/products").expect(200);

      expect(body.total).toBe(fixtures.products.length);
      expect(body.rows).toHaveLength(50);
    });

    it("filters by division", async () => {
      const { body } = await request(http).get("/products?division=Acme%20Gourmet").expect(200);

      // Every seeded product is Acme Gourmet since Acme Pantry was folded into it
      // (11 Dec 2026), so this checks the filter keeps them all; the test
      // below checks that it also excludes.
      expect(body.total).toBe(gourmetProducts);
      for (const row of body.rows) expect(row.division).toBe("Acme Gourmet");
    });

    /**
     * Division is free text because divisions come and go with their products
     * (Acme Pantry went on 11 Dec 2026), so an unknown division finds nothing
     * rather than being dropped.
     */
    it("returns nothing for a division that does not exist", async () => {
      const { body } = await request(http).get("/products?division=Acme%20Nope").expect(200);

      expect(body.total).toBe(0);
    });

    /**
     * What the picker that adds to a range asks for. Filtering in SQL is the
     * only way it can be sure: a client's range runs to hundreds and one page
     * of products cannot be checked against it.
     */
    it("leaves out what a client already has approved", async () => {
      const clients = await request(http).get("/clients").expect(200);
      const clientId = clients.body.rows[0].id;

      const approved = await request(http)
        .get(`/clients/${clientId}/products`)
        .expect(200);

      const { body } = await request(http)
        .get(`/products?notApprovedFor=${clientId}`)
        .expect(200);

      expect(approved.body.total).toBeGreaterThan(0);
      expect(body.total).toBe(fixtures.products.length - approved.body.total);

      const approvedCodes = new Set(
        approved.body.rows.map((row: { code: string }) => row.code),
      );
      for (const row of body.rows) {
        expect(approvedCodes.has(row.code)).toBe(false);
      }
    });

    it("counts the divisions", async () => {
      const { body } = await request(http).get("/products/divisions").expect(200);

      const total = body.reduce(
        (sum: number, row: { count: number }) => sum + row.count,
        0,
      );
      expect(total).toBe(fixtures.products.length);
    });
  });

  describe("GET /clients", () => {
    it("lists the accounts", async () => {
      const { body } = await request(http).get("/clients").expect(200);

      expect(body.total).toBe(fixtures.clients.length);
      expect(body.rows).toHaveLength(50);

      // Every account code is one the contract would accept. The fixture
      // builder keeps Acme's customer numbers verbatim and leaves out any that
      // do not fit (C180, GBD-X101), so a code that fails here means that
      // filter broke.
      const codes = body.rows.map((row: { code: string }) => row.code);
      for (const code of codes) expect(code).toMatch(/^[A-Z]{3}-[A-Z0-9]-\d{4}$/);
    });

    it("returns one client with its branches in the order Acme listed them", async () => {
      const list = await request(http).get("/clients?q=Copper Pot").expect(200);
      const clientId = list.body.rows[0].id;

      const { body } = await request(http).get(`/clients/${clientId}`).expect(200);

      expect(body.code).toBe("TST-B-0001");
      expect(body.addresses.map((a: { label: string }) => a.label)).toEqual([
        "Karama",
        "Al Barsha 2",
        "Sahara Center",
        "Dubai Silicon Oasis",
        "Sharjah Central Mall",
        "Al Wahda Mall",
        "Dalma Mall",
      ]);
    });

    it("returns a client's approved range with custom prices flagged", async () => {
      const list = await request(http).get("/clients?q=Copper Pot").expect(200);
      const clientId = list.body.rows[0].id;

      const { body } = await request(http)
        .get(`/clients/${clientId}/products`)
        .expect(200);

      expect(body.total).toBe(195);
      for (const row of body.rows) {
        expect(row.isCustomPrice).toBe(row.clientPriceFils !== row.basePriceFils);
      }
    });
  });
});
