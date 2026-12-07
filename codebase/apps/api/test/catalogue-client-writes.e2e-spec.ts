import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { StaffContext } from "../src/common/staff/staff-context.js";
import { prisma } from "./prisma-test-client.js";
import { ACTING, startApp } from "./test-app.js";

/**
 * Catalogue and client writes.
 *
 * These work on throwaway records they create themselves rather than on the
 * seeded ones, so the shared database is left as it was found and the
 * assertions do not depend on fixture details. What a *write* must not
 * disturb — frozen order lines, frozen addresses — is pinned next door in
 * invariants.e2e-spec.ts and is not repeated here.
 */
describe("catalogue and client writes", () => {
  let app: INestApplication<App>;
  let http: App;

  const productIds: string[] = [];
  let clientId: string;

  const product = {
    code: "ZZTEST001",
    name: "Test Product",
    brand: "Testing",
    division: "Acme Frozen",
    category: "Testing",
    packing: "1 x 1kg",
    unit: "kg",
    basePriceFils: 2_500,
  };

  beforeAll(async () => {
    // Not a test of authentication: see test-app.ts.
    ({ app, http } = await startApp());

    const created = await request(http).post("/products").send(product).expect(201);
    productIds.push(created.body.id);

    const client = await request(http)
      .post("/clients")
      .send({
        code: "TST-T-0001",
        name: "Test Catering",
        contactName: "Test Contact",
        email: "writes-test@acmefoods.example",
        phone: "+971500000000",
        paymentTerms: "30 days",
        addresses: [
          { label: "Test Kitchen", line: "1 Test Street", area: "Testville" },
        ],
      })
      .expect(201);
    clientId = client.body.id;
  });

  afterAll(async () => {
    // Every filter names its rows. When setup fails before the client exists,
    // `clientId` is undefined, and Prisma reads `{ clientId: undefined }` as
    // no filter at all: these deletes would then reach every client's rows.
    const clientIds = clientId ? [clientId] : [];
    await prisma.approvedProduct.deleteMany({
      where: {
        OR: [{ clientId: { in: clientIds } }, { productId: { in: productIds } }],
      },
    });
    await prisma.addressVersion.deleteMany({
      where: { address: { clientId: { in: clientIds } } },
    });
    await prisma.address.deleteMany({ where: { clientId: { in: clientIds } } });
    await prisma.client.deleteMany({ where: { id: { in: clientIds } } });
    await prisma.product.deleteMany({ where: { id: { in: productIds } } });

    await app.close();
    await prisma.$disconnect();
  });

  describe("products", () => {
    it("refuses a code another product already uses", async () => {
      const { body } = await request(http)
        .post("/products")
        .send({ ...product, name: "Another" })
        .expect(409);

      expect(body.error.code).toBe("conflict");
      expect(body.error.message).toContain("code");
    });

    /*
     * Divisions stopped being an enum on 26 Oct 2026: Acme adds one by filing a
     * product under it. What is still refused is an empty one, and what is
     * quietly corrected is a spelling that already exists in another case.
     */
    it("creates a division by being the first product in it", async () => {
      const created = await request(http)
        .post("/products")
        .send({ ...product, code: "ZZTEST010", division: "Acme Imaginary" })
        .expect(201);
      productIds.push(created.body.id);

      const { body } = await request(http).get("/products/divisions").expect(200);
      const divisions = (body as { division: string }[]).map((d) => d.division);

      expect(divisions).toContain("Acme Imaginary");
    });

    it("files a differently-cased name under the division that exists", async () => {
      const created = await request(http)
        .post("/products")
        .send({ ...product, code: "ZZTEST011", division: "  acme   frozen  " })
        .expect(201);
      productIds.push(created.body.id);

      const { body } = await request(http)
        .get(`/products/${created.body.id}`)
        .expect(200);

      // Acme Frozen exists for this suite because beforeAll filed a product
      // under it. Not "acme frozen", and not a second tab in the catalogue.
      expect(body.division).toBe("Acme Frozen");
    });

    it("still refuses a division that is only whitespace", async () => {
      const { body } = await request(http)
        .post("/products")
        .send({ ...product, code: "ZZTEST012", division: "   " })
        .expect(400);

      expect(body.error.issues?.[0]?.path).toBe("division");
    });

    it("corrects a product's details", async () => {
      await request(http)
        .patch(`/products/${productIds[0]}`)
        .send({ ...product, name: "Test Product Renamed", basePriceFils: 3_000 })
        .expect(200);

      const { body } = await request(http)
        .get(`/products/${productIds[0]}`)
        .expect(200);

      expect(body.name).toBe("Test Product Renamed");
      expect(body.basePriceFils).toBe(3_000);
    });

    /**
     * The admin's product form saves details and status in one Save, so the
     * detail route has to carry status too. Dropping it silently was a real
     * regression when the admin moved onto the API.
     */
    it("saves a status change alongside the details", async () => {
      await request(http)
        .patch(`/products/${productIds[0]}`)
        .send({ ...product, name: "Test Product Renamed", status: "inactive" })
        .expect(200);

      const inactive = await request(http)
        .get(`/products/${productIds[0]}`)
        .expect(200);
      expect(inactive.body.status).toBe("inactive");

      await request(http)
        .patch(`/products/${productIds[0]}`)
        .send({ ...product, name: "Test Product Renamed", status: "active" })
        .expect(200);
    });

    it("hides a product from clients without leaving anyone's range", async () => {
      await request(http)
        .post(`/clients/${clientId}/products`)
        .send({ items: [{ productId: productIds[0], clientPriceFils: 2_000 }] })
        .expect(201);

      await request(http)
        .patch(`/products/${productIds[0]}/status`)
        .send({ status: "inactive" })
        .expect(200);

      const approved = await prisma.approvedProduct.count({
        where: { productId: productIds[0] },
      });
      expect(approved).toBe(1);

      await request(http)
        .patch(`/products/${productIds[0]}/status`)
        .send({ status: "active" })
        .expect(200);
    });

    /**
     * The rule that makes archiving safe: an archived product that stayed
     * approved would still be orderable, and place() would have to decide
     * what it costs.
     */
    it("archiving takes the product out of every client's range", async () => {
      const spare = await request(http)
        .post("/products")
        .send({ ...product, code: "ZZTEST003", name: "Doomed" })
        .expect(201);
      productIds.push(spare.body.id);

      await request(http)
        .post(`/clients/${clientId}/products`)
        .send({ items: [{ productId: spare.body.id, clientPriceFils: 1_500 }] })
        .expect(201);

      const { body } = await request(http)
        .post(`/products/${spare.body.id}/archive`)
        .expect(200);

      expect(body.unapproved).toBe(1);
      expect(
        await prisma.approvedProduct.count({ where: { productId: spare.body.id } }),
      ).toBe(0);

      const archived = await prisma.product.findUniqueOrThrow({
        where: { id: spare.body.id },
      });
      expect(archived.archivedAt).not.toBeNull();

      // Gone from the catalogue, but the row is still there.
      await request(http).get(`/products/${spare.body.id}`).expect(200);
      const list = await request(http).get("/products?q=Doomed").expect(200);
      expect(list.body.total).toBe(0);
    });
  });

  /**
   * The credit limit (decision log, 27 Nov 2026 D7): Administrator only, as
   * a role rather than a switch, so a Sales account holding every switch is
   * still refused.
   */
  describe("the credit limit", () => {
    let salesApp: INestApplication<App>;
    let sales: App;

    beforeAll(async () => {
      const admin = await prisma.staff.findUniqueOrThrow({
        where: { email: ACTING.email },
        select: { id: true, name: true },
      });
      const context: StaffContext = {
        staffId: admin.id,
        name: admin.name,
        role: "Sales",
        permissions: [
          "manageProducts", "manageClients", "managePricing",
          "viewOrders", "updateOrderStatus", "manageUsers",
        ],
        divisions: null,
        sessionId: null,
        device: "Test harness",
        ip: "",
      };

      ({ app: salesApp, http: sales } = await startApp({ as: context }));
    });

    afterAll(async () => {
      await salesApp.close();
    });

    it("is null until an Administrator sets it, then reads back in fils", async () => {
      const before = await request(http).get(`/clients/${clientId}`).expect(200);
      expect(before.body.creditLimitFils).toBeNull();

      await request(http)
        .patch(`/clients/${clientId}/credit-limit`)
        .send({ creditLimitFils: 1_500_000 })
        .expect(200);

      const after = await request(http).get(`/clients/${clientId}`).expect(200);
      expect(after.body.creditLimitFils).toBe(1_500_000);
    });

    it("can be cleared", async () => {
      await request(http)
        .patch(`/clients/${clientId}/credit-limit`)
        .send({ creditLimitFils: null })
        .expect(200);

      const { body } = await request(http).get(`/clients/${clientId}`).expect(200);
      expect(body.creditLimitFils).toBeNull();
    });

    it("refuses a negative or fractional amount", async () => {
      await request(http)
        .patch(`/clients/${clientId}/credit-limit`)
        .send({ creditLimitFils: -1 })
        .expect(400);
      await request(http)
        .patch(`/clients/${clientId}/credit-limit`)
        .send({ creditLimitFils: 10.5 })
        .expect(400);
    });

    it("is refused for Sales, whatever switches they hold", async () => {
      const { body } = await request(sales)
        .patch(`/clients/${clientId}/credit-limit`)
        .send({ creditLimitFils: 1 })
        .expect(403);

      expect(body.error.code).toBe("forbidden");
      expect(body.error.message).toContain("Administrator");

      const { body: client } = await request(http).get(`/clients/${clientId}`).expect(200);
      expect(client.creditLimitFils).toBeNull();
    });
  });

  describe("branches", () => {
    it("gives a new client's branch version 1 of its history", async () => {
      const versions = await prisma.addressVersion.findMany({
        where: { address: { clientId } },
        orderBy: { version: "asc" },
      });

      expect(versions).toHaveLength(1);
      expect(versions[0]).toMatchObject({
        version: 1,
        change: "created",
        label: "Test Kitchen",
        changedByName: ACTING.name,
      });
    });

    it("refuses a second branch with the same label", async () => {
      const { body } = await request(http)
        .post(`/clients/${clientId}/addresses`)
        .send({ label: "Test Kitchen", line: "Somewhere else" })
        .expect(409);

      expect(body.error.code).toBe("conflict");
    });

    it("appends a version when a branch is corrected", async () => {
      const client = await request(http).get(`/clients/${clientId}`).expect(200);
      const addressId = client.body.addresses[0].id;

      await request(http)
        .patch(`/clients/${clientId}/addresses/${addressId}`)
        .send({ label: "Test Kitchen", line: "2 Test Street", area: "Testville" })
        .expect(200);

      const versions = await prisma.addressVersion.findMany({
        where: { addressId },
        orderBy: { version: "asc" },
      });

      expect(versions.map((v) => v.version)).toEqual([1, 2]);
      expect(versions[1]).toMatchObject({ change: "updated", line: "2 Test Street" });
    });

    it("removes a branch without losing it", async () => {
      const client = await request(http).get(`/clients/${clientId}`).expect(200);
      const addressId = client.body.addresses[0].id;

      await request(http)
        .delete(`/clients/${clientId}/addresses/${addressId}`)
        .expect(200);

      const after = await request(http).get(`/clients/${clientId}`).expect(200);
      expect(after.body.addresses).toHaveLength(0);

      const row = await prisma.address.findUniqueOrThrow({ where: { id: addressId } });
      expect(row.removedAt).not.toBeNull();

      const versions = await prisma.addressVersion.findMany({
        where: { addressId },
        orderBy: { version: "asc" },
      });
      expect(versions.at(-1)).toMatchObject({ version: 3, change: "removed" });
    });

    /**
     * The wart the modelling plan called out: a removed "Karama" blocks a new
     * one, and the import matches on client code plus label and never deletes,
     * so re-adding has to land on the same row with its history intact.
     */
    it("revives a removed branch rather than inserting a second one", async () => {
      const removed = await prisma.address.findFirstOrThrow({
        where: { clientId, label: "Test Kitchen" },
      });

      const { body } = await request(http)
        .post(`/clients/${clientId}/addresses`)
        .send({ label: "Test Kitchen", line: "3 Test Street", area: "Testville" })
        .expect(201);

      expect(body.revived).toBe(true);
      expect(body.id).toBe(removed.id);

      expect(await prisma.address.count({ where: { clientId } })).toBe(1);

      const versions = await prisma.addressVersion.findMany({
        where: { addressId: removed.id },
        orderBy: { version: "asc" },
      });
      // Dense, and the removal is still in the record rather than edited away.
      expect(versions.map((v) => v.version)).toEqual([1, 2, 3, 4]);
      expect(versions.map((v) => v.change)).toEqual([
        "created",
        "updated",
        "removed",
        "created",
      ]);
    });

    it("reads an address's history back, newest first", async () => {
      const address = await prisma.address.findFirstOrThrow({
        where: { clientId, label: "Test Kitchen" },
      });

      const { body } = await request(http)
        .get(`/clients/${clientId}/addresses/${address.id}/history`)
        .expect(200);

      expect(body.map((entry: { version: number }) => entry.version)).toEqual([
        4, 3, 2, 1,
      ]);
      // Every entry is a whole snapshot rather than a diff, because an order
      // points at one of these and has to read it on its own.
      expect(body[0]).toMatchObject({
        change: "created",
        label: "Test Kitchen",
        line: "3 Test Street",
        changedByName: ACTING.name,
      });
      expect(body[3]).toMatchObject({
        version: 1,
        change: "created",
        line: "1 Test Street",
      });
    });

    it("refuses a rename onto a label this client already uses", async () => {
      const address = await prisma.address.findFirstOrThrow({
        where: { clientId, label: "Test Kitchen" },
      });

      await request(http)
        .post(`/clients/${clientId}/addresses`)
        .send({ label: "Test Annex", line: "4 Test Street" })
        .expect(201);

      const { body } = await request(http)
        .patch(`/clients/${clientId}/addresses/${address.id}`)
        .send({ label: "Test Annex", line: "3 Test Street" })
        .expect(409);

      expect(body.error.code).toBe("conflict");
      expect(body.error.message).toContain("Test Annex");
    });
  });

  describe("the approved range", () => {
    it("skips products the client already has rather than failing", async () => {
      const { body } = await request(http)
        .post(`/clients/${clientId}/products`)
        .send({
          items: [
            { productId: productIds[0], clientPriceFils: 9_999 },
            { productId: productIds[0], clientPriceFils: 9_999 },
          ],
        })
        .expect(201);

      expect(body.added).toBe(0);

      const row = await prisma.approvedProduct.findUniqueOrThrow({
        where: { clientId_productId: { clientId, productId: productIds[0]! } },
      });
      // Skipped means left alone: the existing price is not overwritten.
      expect(row.clientPriceFils).toBe(2_000);
    });

    it("refuses to approve an archived product", async () => {
      const archived = productIds.at(-1)!;

      const { body } = await request(http)
        .post(`/clients/${clientId}/products`)
        .send({ items: [{ productId: archived, clientPriceFils: 100 }] })
        .expect(409);

      expect(body.error.message).toContain("archived");
    });

    it("sets the price this client pays", async () => {
      await request(http)
        .patch(`/clients/${clientId}/products/${productIds[0]}`)
        .send({ clientPriceFils: 1_234, moq: 5 })
        .expect(200);

      const { body } = await request(http)
        .get(`/clients/${clientId}/products`)
        .expect(200);

      expect(body.rows[0]).toMatchObject({
        clientPriceFils: 1_234,
        moq: 5,
        isCustomPrice: true,
      });
    });

    it("rejects a price that is not a whole number of fils", async () => {
      const { body } = await request(http)
        .patch(`/clients/${clientId}/products/${productIds[0]}`)
        .send({ clientPriceFils: 12.5 })
        .expect(400);

      expect(body.error.issues?.[0]?.path).toBe("clientPriceFils");
    });

    it("takes a product out of the range for good", async () => {
      await request(http)
        .delete(`/clients/${clientId}/products/${productIds[0]}`)
        .expect(200);

      expect(
        await prisma.approvedProduct.count({
          where: { clientId, productId: productIds[0] },
        }),
      ).toBe(0);
    });
  });

  /**
   * The range row is hard-deleted on removal and on archive, so the only
   * record of what a client paid, and who decided it, is the entry written
   * beside each change. One product is walked through its whole life here.
   */
  describe("the range's history", () => {
    let productId: string;

    const history = async () =>
      // A page: the screen reads it fifty at a time, so the API answers that way.
      (await request(http).get(`/clients/${clientId}/products/history`).expect(200))
        .body.rows as {
        change: string;
        productCode: string;
        productName: string;
        by: string;
        detail: unknown[];
        importRunId?: string;
      }[];

    beforeAll(async () => {
      const created = await request(http)
        .post("/products")
        .send({ ...product, code: "ZZTEST009", name: "Test History Product" })
        .expect(201);
      productId = created.body.id;
      productIds.push(productId);
    });

    it("records a product entering the range, with the price it was given", async () => {
      await request(http)
        .post(`/clients/${clientId}/products`)
        .send({ items: [{ productId, clientPriceFils: 2_500, moq: 6 }] })
        .expect(201);

      const [entry] = await history();
      expect(entry).toMatchObject({ change: "approved", productCode: "ZZTEST009", by: ACTING.name });
      expect(entry!.detail).toEqual(
        expect.arrayContaining([
          { field: "price", from: null, to: 2_500 },
          { field: "moq", from: null, to: 6 },
        ]),
      );
    });

    it("records a price change with what it was before", async () => {
      await request(http)
        .patch(`/clients/${clientId}/products/${productId}`)
        .send({ clientPriceFils: 2_200, moq: 6 })
        .expect(200);

      const [entry] = await history();
      expect(entry!.change).toBe("priced");
      // Only the field that moved. MOQ was 6 and stays 6, so it is not listed.
      expect(entry!.detail).toEqual([{ field: "price", from: 2_500, to: 2_200 }]);
    });

    it("writes nothing for a save that changed nothing", async () => {
      const before = (await history()).length;

      await request(http)
        .patch(`/clients/${clientId}/products/${productId}`)
        .send({ clientPriceFils: 2_200, moq: 6 })
        .expect(200);

      expect((await history()).length).toBe(before);
    });

    it("records a removal with the price the product had", async () => {
      await request(http)
        .delete(`/clients/${clientId}/products/${productId}`)
        .expect(200);

      const [entry] = await history();
      expect(entry).toMatchObject({ change: "removed", productCode: "ZZTEST009" });
      expect(entry!.detail).toEqual(
        expect.arrayContaining([{ field: "price", from: 2_200, to: null }]),
      );
    });

    it("records every client an archived product leaves", async () => {
      await request(http)
        .post(`/clients/${clientId}/products`)
        .send({ items: [{ productId, clientPriceFils: 2_000 }] })
        .expect(201);

      await request(http).post(`/products/${productId}/archive`).expect(200);

      const [entry] = await history();
      expect(entry).toMatchObject({ change: "archived", productCode: "ZZTEST009" });
      expect(entry!.detail).toEqual(
        expect.arrayContaining([{ field: "price", from: 2_000, to: null }]),
      );
      // Frozen: the product's name still reads after it has left the catalogue.
      expect(entry!.productName).toBe("Test History Product");
    });

    it("lists the whole life, newest first", async () => {
      const changes = (await history())
        .filter((entry) => entry.productCode === "ZZTEST009")
        .map((entry) => entry.change);

      expect(changes).toEqual(["archived", "approved", "removed", "priced", "approved"]);
    });
  });
});
