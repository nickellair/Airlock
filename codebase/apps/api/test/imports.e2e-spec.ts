import type { INestApplication } from "@nestjs/common";
import ExcelJS from "exceljs";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ImportPreview, ImportRowPreview } from "@app/contracts";
import { prisma } from "./prisma-test-client.js";
import type { StaffContext } from "../src/common/staff/staff-context.js";
import { ACTING, startApp } from "./test-app.js";

/** Build a one-sheet workbook in memory, the way a person would in Excel. */
async function sheet(header: string[], rows: (string | number)[][]) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Sheet1");
  worksheet.addRow(header);
  for (const row of rows) worksheet.addRow(row);

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

describe("imports", () => {
  let app: INestApplication<App>;
  let http: App;
  const runIds: string[] = [];
  const productCodes = ["ZZIMP001", "ZZIMP002"];
  /**
   * Prices this suite overwrote on seeded rows, put back in afterAll.
   *
   * Restoring inside the test would leave the database dirty whenever an
   * assertion before it failed, which is exactly when somebody is least
   * likely to notice.
   */
  const prices: {
    clientId: string;
    productId: string;
    clientPriceFils: number;
    moq?: number | null;
    packing?: string | null;
    unit?: string | null;
  }[] = [];
  /** Rows this suite's imports added rather than changed, deleted in afterAll. */
  const added: { clientId: string; productId: string }[] = [];

  beforeAll(async () => {
    // Not a test of authentication: see test-app.ts.
    ({ app, http } = await startApp());
  });

  afterAll(async () => {
    for (const row of prices) {
      await prisma.approvedProduct.update({
        where: {
          clientId_productId: {
            clientId: row.clientId,
            productId: row.productId,
          },
        },
        // undefined leaves a column alone; null puts the blank back.
        data: {
          clientPriceFils: row.clientPriceFils,
          moq: row.moq,
          packing: row.packing,
          unit: row.unit,
        },
      });
    }

    for (const row of added) {
      await prisma.approvedProduct.deleteMany({ where: row });
    }
    await prisma.approvedProduct.deleteMany({
      where: { product: { code: { in: productCodes } } },
    });
    await prisma.product.deleteMany({ where: { code: { in: productCodes } } });
    await prisma.approvedProductEvent.deleteMany({
      where: { importRunId: { in: runIds } },
    });
    await prisma.importRun.deleteMany({ where: { id: { in: runIds } } });
    await app.close();
    await prisma.$disconnect();
  });

  async function preview(
    kind: string,
    file: Buffer,
    name = "upload.xlsx",
  ): Promise<ImportPreview> {
    const { body } = await request(http)
      .post(`/imports/${kind}/preview`)
      .attach("file", file, name)
      .expect(200);

    runIds.push(body.runId);
    return body;
  }

  /** The same upload, confined to one client's rows. */
  async function previewForClient(
    kind: string,
    file: Buffer,
    clientCode: string,
  ): Promise<ImportPreview> {
    const { body } = await request(http)
      .post(`/imports/${kind}/preview?client=${encodeURIComponent(clientCode)}`)
      .attach("file", file, "upload.xlsx")
      .expect(200);

    runIds.push(body.runId);
    return body;
  }

  const find = (rows: ImportRowPreview[], label: string) =>
    rows.find((row) => row.label.includes(label));

  describe("products", () => {
    const header = [
      "Code", "Name", "Division", "Category", "Packing", "Unit",
      "Base price", "MOQ", "Status",
    ];

    it("sorts rows into new, updated, unchanged and needs attention", async () => {
      const existing = await prisma.product.findFirstOrThrow({
        where: { archivedAt: null },
      });

      const file = await sheet(header, [
        // New.
        ["ZZIMP001", "TEST IMPORT PRODUCT", "Acme Gourmet", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
        // Unchanged: the row the database already holds.
        [
          existing.code, existing.name, existing.division, existing.category,
          existing.packing, existing.unit, (existing.basePriceFils / 100).toFixed(2),
          existing.moq ?? "", existing.status,
        ],
        // Needs attention: a division no product is filed under. Divisions
        // are data now, so an unknown one is one that does not exist yet.
        ["ZZIMP002", "BAD DIVISION", "Acme Imaginary", "Testing", "1 x 1kg", "kg", "5.00", "", "active"],
        // Needs attention: no price.
        ["ZZIMP003", "NO PRICE", "Acme Gourmet", "Testing", "1 x 1kg", "kg", "", "", "active"],
      ]);

      const result = await preview("products", file);

      expect(result.counts).toMatchObject({
        new: 1,
        unchanged: 1,
        needsAttention: 2,
      });
      expect(find(result.rows, "Acme Imaginary") ?? find(result.rows, "BAD DIVISION"))
        .toMatchObject({ verdict: "needsAttention" });
      expect(find(result.rows, "NO PRICE")?.reason).toBe("Base price is missing");
    });

    /** Nothing is saved until confirm. The spec's whole preview promise. */
    it("writes nothing at preview", async () => {
      expect(
        await prisma.product.count({ where: { code: "ZZIMP001" } }),
      ).toBe(0);
    });

    it("applies exactly the rows the preview showed", async () => {
      const file = await sheet(header, [
        ["ZZIMP001", "TEST IMPORT PRODUCT", "Acme Gourmet", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
        ["ZZIMP002", "BAD DIVISION", "Acme Imaginary", "Testing", "1 x 1kg", "kg", "5.00", "", "active"],
      ]);
      const result = await preview("products", file);

      const { body } = await request(http)
        .post(`/imports/runs/${result.runId}/confirm`)
        .expect(200);

      expect(body).toMatchObject({ added: 1, updated: 0, skipped: 1 });

      const created = await prisma.product.findUniqueOrThrow({
        where: { code: "ZZIMP001" },
      });
      expect(created.name).toBe("TEST IMPORT PRODUCT");
      expect(created.basePriceFils).toBe(1_000);

      // The row that needed attention was skipped, not guessed at.
      expect(await prisma.product.count({ where: { code: "ZZIMP002" } })).toBe(0);
    });

    it("reports a second run over the same file as updated, not new", async () => {
      const file = await sheet(header, [
        ["ZZIMP001", "TEST IMPORT RENAMED", "Acme Gourmet", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
      ]);
      const result = await preview("products", file);

      expect(result.counts).toMatchObject({ new: 0, updated: 1 });
      expect(find(result.rows, "ZZIMP001")?.changes).toContainEqual({
        field: "Name",
        from: "TEST IMPORT PRODUCT",
        to: "TEST IMPORT RENAMED",
      });
    });

    it("refuses to apply the same run twice", async () => {
      const file = await sheet(header, [
        ["ZZIMP001", "TEST IMPORT PRODUCT", "Acme Gourmet", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
      ]);
      const result = await preview("products", file);

      await request(http).post(`/imports/runs/${result.runId}/confirm`).expect(200);

      const { body } = await request(http)
        .post(`/imports/runs/${result.runId}/confirm`)
        .expect(409);
      expect(body.error.message).toContain("already been applied");
    });

    it("rejects a file with no column for the code", async () => {
      const file = await sheet(["Name", "Division"], [["x", "Acme Gourmet"]]);

      const { body } = await request(http)
        .post("/imports/products/preview")
        .attach("file", file, "nope.xlsx")
        .expect(400);

      expect(body.error.message).toContain("code");
    });
  });

  describe("approved prices", () => {
    it("flags a price that moves by more than a fifth", async () => {
      const approved = await prisma.approvedProduct.findFirstOrThrow({
        where: { clientPriceFils: { gt: 1_000 } },
        include: { client: true, product: true },
      });

      const file = await sheet(
        ["Client code", "Product code", "Client price"],
        [
          [
            approved.client.code,
            approved.product.code,
            (approved.clientPriceFils / 1_000).toFixed(2),
          ],
        ],
      );

      const result = await preview("approvedProducts", file);

      expect(result.counts.updated).toBe(1);
      expect(result.rows[0]!.warning).toContain("Typo?");
    });

    it("records each row it changed, pointing back at the run", async () => {
      // A price-only sheet clears MOQ, packing and unit, so a seeded row that
      // carries any of them would make the diff wider than the assertion and
      // would leave the database changed after the restore below.
      const approved = await prisma.approvedProduct.findFirstOrThrow({
        where: {
          clientPriceFils: { gt: 1_000 },
          moq: null,
          packing: null,
          unit: null,
        },
        include: { client: true, product: true },
      });
      prices.push({
        clientId: approved.clientId,
        productId: approved.productId,
        clientPriceFils: approved.clientPriceFils,
        moq: approved.moq,
        packing: approved.packing,
        unit: approved.unit,
      });
      const newPrice = approved.clientPriceFils + 100;

      const file = await sheet(
        ["Client code", "Product code", "Client price"],
        [[approved.client.code, approved.product.code, (newPrice / 100).toFixed(2)]],
      );
      const { runId } = await preview("approvedProducts", file);
      await request(http).post(`/imports/runs/${runId}/confirm`).expect(200);

      const { body } = await request(http)
        .get(`/clients/${approved.clientId}/products/history?productId=${approved.productId}`)
        .expect(200);

      expect(body.rows[0]).toMatchObject({
        change: "priced",
        productCode: approved.product.code,
        by: ACTING.name,
        importRunId: runId,
      });
      expect(body.rows[0].detail).toEqual([
        { field: "price", from: approved.clientPriceFils, to: newPrice },
      ]);
    });

    it("needs attention for a client code that does not exist", async () => {
      const file = await sheet(
        ["Client code", "Product code", "Client price"],
        [["TST-Z-9999", "BAKE0003", "5.00"]],
      );

      const result = await preview("approvedProducts", file);

      expect(result.rows[0]).toMatchObject({
        verdict: "needsAttention",
        reason: "Unknown client code TST-Z-9999",
      });
    });
  });

  /**
   * The spec gives this import two doors: every client from the Clients
   * list, or one client from their own page. From a client's page a row for
   * somebody else is a mistake, not an instruction — so it is skipped and
   * says where to take it instead.
   */
  describe("confined to one client", () => {
    async function twoClientsFile() {
      const [first, second] = await prisma.client.findMany({
        orderBy: { code: "asc" },
        take: 2,
        select: { code: true },
      });

      return {
        first: first!.code,
        second: second!.code,
        file: await sheet(
          ["Client code", "Product code", "Client price"],
          [
            [first!.code, "BAKE0003", "3.75"],
            [second!.code, "BAKE0003", "3.75"],
          ],
        ),
      };
    }

    it("imports both clients' rows when opened from the Clients list", async () => {
      const { file } = await twoClientsFile();
      const result = await preview("approvedProducts", file);

      expect(result.counts.needsAttention).toBe(0);
      expect(result.counts.new + result.counts.updated).toBe(2);
    });

    it("skips the other client's row when opened from a client page", async () => {
      const { first, second, file } = await twoClientsFile();
      const result = await previewForClient("approvedProducts", file, first);

      expect(result.counts.needsAttention).toBe(1);
      expect(result.counts.new + result.counts.updated).toBe(1);

      const skipped = result.rows.find(
        (row) => row.verdict === "needsAttention",
      );
      expect(skipped?.reason).toContain(second);
      expect(skipped?.reason).toContain("Clients list");
    });

    /** The only test in this file that confirms, so the only one that writes. */
    it("does not apply the row it skipped", async () => {
      const { first, second, file } = await twoClientsFile();

      const before = await prisma.approvedProduct.findMany({
        where: { product: { code: "BAKE0003" } },
        select: { clientId: true, productId: true, clientPriceFils: true },
      });
      prices.push(...before);

      // The confined client may not have BAKE0003 yet, in which case the
      // import adds the row rather than repricing it, and putting the old
      // price back cannot undo that.
      const [client, product] = await Promise.all([
        prisma.client.findUniqueOrThrow({ where: { code: first } }),
        prisma.product.findUniqueOrThrow({ where: { code: "BAKE0003" } }),
      ]);
      if (!before.some((row) => row.clientId === client.id)) {
        added.push({ clientId: client.id, productId: product.id });
      }

      const result = await previewForClient("approvedProducts", file, first);
      await request(http)
        .post(`/imports/runs/${result.runId}/confirm`)
        .expect(200);

      // 3.75 is 375 fils. The confined client got it; the other must not have.
      const [confined, other] = await Promise.all([
        prisma.approvedProduct.findFirst({
          where: { client: { code: first }, product: { code: "BAKE0003" } },
          select: { clientPriceFils: true },
        }),
        prisma.approvedProduct.findFirst({
          where: { client: { code: second }, product: { code: "BAKE0003" } },
          select: { clientPriceFils: true },
        }),
      ]);

      expect(confined?.clientPriceFils).toBe(375);
      expect(other?.clientPriceFils ?? 0).not.toBe(375);
    });

    it("is case-insensitive about the client code", async () => {
      const { first, file } = await twoClientsFile();
      const result = await previewForClient(
        "approvedProducts",
        file,
        first.toLowerCase(),
      );

      expect(result.counts.needsAttention).toBe(1);
    });
  });

  describe("orders", () => {
    it("needs attention for an unknown reference, because imports never create orders", async () => {
      const file = await sheet(
        ["Order reference", "SO number"],
        [["AC-000001", "AC-G-LSO/91001"]],
      );

      const result = await preview("orders", file);

      expect(result.rows[0]).toMatchObject({
        verdict: "needsAttention",
        reason: "Unknown order reference AC-000001",
      });
    });

    it("shows that filling the SO on a placed order acknowledges it", async () => {
      const placed = await prisma.order.findFirstOrThrow({
        where: { status: "placed" },
        select: { reference: true },
      });

      const file = await sheet(
        ["Order reference", "SO number"],
        [[placed.reference, "AC-G-LSO/91002"]],
      );

      const result = await preview("orders", file);

      expect(result.rows[0]!.changes).toContainEqual({
        field: "Status",
        from: "Placed",
        to: "Acknowledged",
      });
    });

    it("fills an invoice number on an acknowledged order without delivering it", async () => {
      const order = await prisma.order.findFirstOrThrow({
        where: { status: "acknowledged", invoiceNumber: null },
        select: { reference: true, soNumber: true },
      });

      const file = await sheet(
        ["Order reference", "SO number", "Invoice number"],
        [[order.reference, order.soNumber!, "91003"]],
      );

      const result = await preview("orders", file);

      expect(result.rows[0]!.verdict).toBe("updated");
      expect(result.rows[0]!.changes).toEqual([
        { field: "Invoice number", from: "", to: "91003" },
      ]);
    });

    it("needs attention for an invoice number another order holds", async () => {
      const [acknowledged, holder] = await Promise.all([
        prisma.order.findFirstOrThrow({
          where: { status: "acknowledged", invoiceNumber: null },
          select: { reference: true, soNumber: true },
        }),
        prisma.order.findFirstOrThrow({
          where: { invoiceNumber: { not: null } },
          select: { invoiceNumber: true },
        }),
      ]);

      const file = await sheet(
        ["Order reference", "SO number", "Invoice number"],
        [[acknowledged.reference, acknowledged.soNumber!, holder.invoiceNumber!]],
      );

      const result = await preview("orders", file);

      expect(result.rows[0]!.verdict).toBe("needsAttention");
      expect(result.rows[0]!.reason).toContain("Invoice number already used");
    });
  });

  /**
   * The permission a kind of import needs does not change between previewing
   * it and acting on it. These routes once carried only the staff guard, so
   * anyone signed in could apply or read a run somebody else had previewed.
   *
   * A second app acts as a Sales member: a real account, downgraded. Sales
   * holds manageClients and managePricing but not manageProducts, and is not
   * an Administrator, which decision D3 requires for addresses.
   */
  describe("who may act on a run", () => {
    let sales: App;
    let salesApp: INestApplication<App>;

    beforeAll(async () => {
      const admin = await prisma.staff.findUniqueOrThrow({
        where: { email: ACTING.email },
        select: { id: true, name: true },
      });
      const context: StaffContext = {
        staffId: admin.id,
        name: admin.name,
        role: "Sales",
        permissions: ["manageClients", "managePricing", "viewOrders", "updateOrderStatus"],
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

    async function previewedProductsRun(): Promise<string> {
      const header = [
        "Code", "Name", "Division", "Category", "Packing", "Unit",
        "Base price", "MOQ", "Status",
      ];
      const file = await sheet(header, [
        ["ZZIMP001", "TEST IMPORT PRODUCT", "Acme Gourmet", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
      ]);
      return (await preview("products", file)).runId;
    }

    it("refuses to apply a run whose kind the person may not import", async () => {
      const runId = await previewedProductsRun();

      const { body } = await request(sales)
        .post(`/imports/runs/${runId}/confirm`)
        .expect(403);
      expect(body.error.code).toBe("forbidden");

      // Nothing happened: still waiting, and still the Administrator's to apply.
      const run = await prisma.importRun.findUniqueOrThrow({ where: { id: runId } });
      expect(run.status).toBe("previewed");
    });

    it("refuses to discard it, and to read its rows", async () => {
      const runId = await previewedProductsRun();

      await request(sales).post(`/imports/runs/${runId}/discard`).expect(403);
      await request(sales).get(`/imports/runs/${runId}/rows`).expect(403);

      const run = await prisma.importRun.findUniqueOrThrow({ where: { id: runId } });
      expect(run.status).toBe("previewed");

      // The Administrator still can, which is the other half of the rule.
      await request(http).post(`/imports/runs/${runId}/discard`).expect(200);
    });

    it("holds addresses to the Administrator, whatever switches a person has", async () => {
      const client = await prisma.client.findFirstOrThrow({ select: { code: true } });
      const file = await sheet(
        ["Client code", "Label", "Address code", "Address line", "Area", "Site contact", "Phone"],
        [[client.code, "ZZ Guard Test", "", "1 Guard Street", "Testville", "", ""]],
      );
      const { runId } = await preview("addresses", file);

      // Sales may manage clients and still may not touch their addresses.
      await request(sales).post(`/imports/runs/${runId}/confirm`).expect(403);

      const run = await prisma.importRun.findUniqueOrThrow({ where: { id: runId } });
      expect(run.status).toBe("previewed");
      expect(
        await prisma.address.count({ where: { label: "ZZ Guard Test" } }),
      ).toBe(0);
    });

    it("answers an unknown run with 404, not with a permission error", async () => {
      await request(sales).post("/imports/runs/no-such-run/confirm").expect(404);
    });
  });

  describe("history", () => {
    it("lists past imports with who ran them and what happened", async () => {
      const { body } = await request(http)
        .get("/imports/history?kind=products")
        .expect(200);

      expect(body.length).toBeGreaterThan(0);
      expect(body[0]).toMatchObject({ kind: "products", by: ACTING.name });
    });
  });
});
