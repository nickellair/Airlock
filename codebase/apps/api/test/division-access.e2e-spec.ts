import type { INestApplication } from "@nestjs/common";
import ExcelJS from "exceljs";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ImportPreview } from "@app/contracts";
import type { StaffContext } from "../src/common/staff/staff-context.js";
import { prisma } from "./prisma-test-client.js";
import { ACTING, startApp } from "./test-app.js";

/**
 * Division access (7 Dec 2026): a staff member denied a division cannot see,
 * edit, import, export or approve its products. Catalogue only: clients and
 * orders are not touched.
 *
 * The restricted account is a Sales role holding every permission switch, so
 * each refusal here can only come from the division rule and never from a
 * missing switch. It works with Acme Gourmet and not with Acme Frozen.
 *
 * The seed carries Acme Gourmet only (Acme Pantry was folded into it on 11 Dec
 * 2026, and Acme's exports hold no frozen lines), so the suite creates its own
 * Acme Frozen product and removes it at the end. Test files run one at a time,
 * so no other suite counts it.
 */
const OPEN = "Acme Gourmet";
const CLOSED = "Acme Frozen";

async function sheet(header: string[], rows: (string | number)[][]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Sheet1");
  worksheet.addRow(header);
  for (const row of rows) worksheet.addRow(row);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

describe("division access", () => {
  let adminApp: INestApplication<App>;
  let admin: App;
  let restrictedApp: INestApplication<App>;
  let restricted: App;

  let openProduct: { id: string; code: string };
  let closedProduct: { id: string; code: string };
  let clientId = "";
  let staffId = "";
  const runIds: string[] = [];

  beforeAll(async () => {
    ({ app: adminApp, http: admin } = await startApp());

    const acting = await prisma.staff.findUniqueOrThrow({
      where: { email: ACTING.email },
      select: { id: true, name: true },
    });
    const context: StaffContext = {
      staffId: acting.id,
      name: acting.name,
      role: "Sales",
      permissions: [
        "manageProducts", "manageClients", "managePricing",
        "viewOrders", "updateOrderStatus", "manageUsers",
      ],
      divisions: [OPEN],
      sessionId: null,
      device: "Test harness",
      ip: "",
    };
    ({ app: restrictedApp, http: restricted } = await startApp({ as: context }));

    const client = await prisma.client.findUniqueOrThrow({ where: { code: "TST-B-0002" } });
    clientId = client.id;

    // Products this client does not have yet, one from each division, so the
    // range tests can try to add them.
    const notOnRange = (division: string) =>
      prisma.product.findFirstOrThrow({
        where: { division, archivedAt: null, approved: { none: { clientId } } },
        orderBy: { code: "asc" },
        select: { id: true, code: true },
      });
    openProduct = await notOnRange(OPEN);
    closedProduct = await prisma.product.create({
      data: {
        code: "ZZDIV900",
        name: "DIVISION ACCESS TEST LINE",
        division: CLOSED,
        category: "Testing",
        packing: "1 x 1kg",
        unit: "kg",
        basePriceFils: 1000,
      },
      select: { id: true, code: true },
    });

    // A staff account to set access on, written directly so no invitation
    // email is sent from a test.
    staffId = (
      await prisma.staff.create({
        data: {
          name: "Division Test",
          email: "division.test@example.invalid",
          role: "Sales",
          permissions: ["managePricing"],
        },
        select: { id: true },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.approvedProductEvent.deleteMany({
      where: { clientId, productId: { in: [openProduct.id, closedProduct.id] } },
    });
    await prisma.approvedProduct.deleteMany({
      where: { clientId, productId: { in: [openProduct.id, closedProduct.id] } },
    });
    await prisma.importRun.deleteMany({ where: { id: { in: runIds } } });
    await prisma.product.deleteMany({ where: { id: closedProduct.id } });
    await prisma.staff.deleteMany({ where: { id: staffId } });
    await restrictedApp.close();
    await adminApp.close();
    await prisma.$disconnect();
  });

  describe("reading the catalogue", () => {
    it("lists only the divisions the account works with", async () => {
      const { body } = await request(restricted).get("/products/divisions").expect(200);
      expect(body.map((row: { division: string }) => row.division)).toEqual([OPEN]);
    });

    it("lists only products in those divisions, and an empty page for a closed one", async () => {
      const { body } = await request(restricted).get("/products").expect(200);
      expect(body.total).toBeGreaterThan(0);
      expect(body.rows.every((row: { division: string }) => row.division === OPEN)).toBe(true);

      const closed = await request(restricted)
        .get(`/products?division=${encodeURIComponent(CLOSED)}`)
        .expect(200);
      expect(closed.body.total).toBe(0);
    });

    it("refuses to open a product in a closed division, and names the division", async () => {
      const { body } = await request(restricted)
        .get(`/products/${closedProduct.id}`)
        .expect(403);
      expect(body.error.message).toContain(CLOSED);

      await request(restricted).get(`/products/${openProduct.id}`).expect(200);
    });

    it("leaves closed products out of search and the catalogue snapshot", async () => {
      const search = await request(restricted)
        .get(`/search?q=${encodeURIComponent(closedProduct.code)}`)
        .expect(200);
      expect(
        search.body.filter((hit: { group: string }) => hit.group === "Products"),
      ).toEqual([]);

      const snapshot = await request(restricted).get("/dashboard/catalogue").expect(200);
      expect(snapshot.body.map((row: { division: string }) => row.division)).toEqual([OPEN]);
    });

    it("changes nothing for an account with every division", async () => {
      const { body } = await request(admin).get("/products/divisions").expect(200);
      expect(body.map((row: { division: string }) => row.division)).toEqual(
        expect.arrayContaining([OPEN, CLOSED]),
      );
    });
  });

  describe("changing the catalogue", () => {
    const input = (division: string) => ({
      code: "ZZDIV001",
      name: "DIVISION ACCESS TEST",
      division,
      category: "Testing",
      packing: "1 x 1kg",
      unit: "kg",
      basePriceFils: 1000,
    });

    it("refuses to create a product in a closed division, or to found a new one", async () => {
      await request(restricted).post("/products").send(input(CLOSED)).expect(403);
      await request(restricted).post("/products").send(input("Acme Brand New")).expect(403);
      expect(await prisma.product.count({ where: { code: "ZZDIV001" } })).toBe(0);
    });

    it("refuses to change, hide or archive a product in a closed division", async () => {
      await request(restricted)
        .patch(`/products/${closedProduct.id}/status`)
        .send({ status: "inactive" })
        .expect(403);
      await request(restricted).post(`/products/${closedProduct.id}/archive`).expect(403);

      const product = await prisma.product.findUniqueOrThrow({ where: { id: closedProduct.id } });
      expect(product.status).toBe("active");
      expect(product.archivedAt).toBeNull();
    });
  });

  describe("a client's range", () => {
    it("refuses to add a product from a closed division, and adds nothing", async () => {
      const { body } = await request(restricted)
        .post(`/clients/${clientId}/products`)
        .send({
          items: [
            { productId: openProduct.id, clientPriceFils: 1000 },
            { productId: closedProduct.id, clientPriceFils: 1000 },
          ],
        })
        .expect(403);
      expect(body.error.message).toContain(CLOSED);

      expect(
        await prisma.approvedProduct.count({
          where: { clientId, productId: { in: [openProduct.id, closedProduct.id] } },
        }),
      ).toBe(0);
    });

    it("still adds a product from an open division", async () => {
      await request(restricted)
        .post(`/clients/${clientId}/products`)
        .send({ items: [{ productId: openProduct.id, clientPriceFils: 1000 }] })
        .expect((response) => expect(response.status).toBeLessThan(300));
    });

    it("refuses to reprice or remove a line from a closed division", async () => {
      // Approved by the Administrator, who has every division.
      await request(admin)
        .post(`/clients/${clientId}/products`)
        .send({ items: [{ productId: closedProduct.id, clientPriceFils: 1000 }] })
        .expect((response) => expect(response.status).toBeLessThan(300));

      await request(restricted)
        .patch(`/clients/${clientId}/products/${closedProduct.id}`)
        .send({ clientPriceFils: 2000 })
        .expect(403);
      await request(restricted)
        .delete(`/clients/${clientId}/products/${closedProduct.id}`)
        .expect(403);

      // The line is still listed: the client is theirs, only the product is not.
      const { body } = await request(restricted)
        .get(`/clients/${clientId}/products?q=${closedProduct.code}`)
        .expect(200);
      expect(body.rows.map((row: { division: string }) => row.division)).toEqual([CLOSED]);
    });
  });

  describe("imports and exports", () => {
    it("marks an import row in a closed division as needing attention", async () => {
      const file = await sheet(
        ["Code", "Name", "Division", "Category", "Packing", "Unit", "Base price", "MOQ", "Status"],
        [
          ["ZZDIV002", "OPEN DIVISION ROW", OPEN, "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
          ["ZZDIV003", "CLOSED DIVISION ROW", CLOSED, "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
        ],
      );

      const { body } = await request(restricted)
        .post("/imports/products/preview")
        .attach("file", file, "division.xlsx")
        .expect(200);
      const preview = body as ImportPreview;
      runIds.push(preview.runId);

      const closed = preview.rows.find((row) => row.label.includes("ZZDIV003"));
      expect(closed?.verdict).toBe("needsAttention");
      expect(closed?.reason).toContain(CLOSED);
      expect(preview.rows.find((row) => row.label.includes("ZZDIV002"))?.verdict).toBe("new");
    });

    it("exports only the products in the account's divisions", async () => {
      const { text } = await request(restricted).get("/exports/products?format=csv").expect(200);
      expect(text).toContain(OPEN);
      expect(text).not.toContain(CLOSED);
    });
  });

  describe("setting access on an account", () => {
    it("starts with every division", async () => {
      const { body } = await request(admin).get(`/staff/${staffId}`).expect(200);
      expect(body.divisions).toBeNull();
    });

    it("saves named divisions, and every division again", async () => {
      const save = (divisions: string[] | null | undefined, role = "Sales") =>
        request(admin)
          .patch(`/staff/${staffId}`)
          .send({
            name: "Division Test",
            email: "division.test@example.invalid",
            role,
            permissions: ["managePricing"],
            divisions,
          });

      await save([OPEN]).expect(200);
      expect((await request(admin).get(`/staff/${staffId}`)).body.divisions).toEqual([OPEN]);

      // A caller that predates division access leaves the field out, and the
      // restriction must survive its save.
      await save(undefined).expect(200);
      expect((await request(admin).get(`/staff/${staffId}`)).body.divisions).toEqual([OPEN]);

      await save(null).expect(200);
      expect((await request(admin).get(`/staff/${staffId}`)).body.divisions).toBeNull();

      // An empty list would open an empty catalogue, so it is refused.
      await save([]).expect(400);

      // An Administrator always has every division, whatever is sent.
      await save([OPEN], "Administrator").expect(200);
      expect((await request(admin).get(`/staff/${staffId}`)).body.divisions).toBeNull();
    });

    it("lists every division for the switches, whoever is asking", async () => {
      const { body } = await request(restricted).get("/staff/divisions").expect(200);
      expect(body).toEqual(expect.arrayContaining([OPEN, CLOSED]));
    });
  });
});
