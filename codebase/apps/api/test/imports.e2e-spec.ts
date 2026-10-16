import { Logger } from "nestjs-pino";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import ExcelJS from "exceljs";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ImportPreview, ImportRowPreview } from "@app/contracts";
import { AppModule } from "../src/app.module.js";
import { ApiExceptionFilter } from "../src/common/errors/api-exception.filter.js";
import { prisma } from "./prisma-test-client.js";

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

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new ApiExceptionFilter(app.get(Logger)));
    await app.init();
    http = app.getHttpServer();
  });

  afterAll(async () => {
    await prisma.approvedProduct.deleteMany({
      where: { product: { code: { in: productCodes } } },
    });
    await prisma.product.deleteMany({ where: { code: { in: productCodes } } });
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
        ["ZZIMP001", "TEST IMPORT PRODUCT", "Acme Frozen", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
        // Unchanged: the row the database already holds.
        [
          existing.code, existing.name, existing.division, existing.category,
          existing.packing, existing.unit, (existing.basePriceFils / 100).toFixed(2),
          existing.moq ?? "", existing.status,
        ],
        // Needs attention: a division that is not one of Acme's.
        ["ZZIMP002", "BAD DIVISION", "Acme Imaginary", "Testing", "1 x 1kg", "kg", "5.00", "", "active"],
        // Needs attention: no price.
        ["ZZIMP003", "NO PRICE", "Acme Frozen", "Testing", "1 x 1kg", "kg", "", "", "active"],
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
        ["ZZIMP001", "TEST IMPORT PRODUCT", "Acme Frozen", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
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
        ["ZZIMP001", "TEST IMPORT RENAMED", "Acme Frozen", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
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
        ["ZZIMP001", "TEST IMPORT PRODUCT", "Acme Frozen", "Testing", "1 x 1kg", "kg", "10.00", "", "active"],
      ]);
      const result = await preview("products", file);

      await request(http).post(`/imports/runs/${result.runId}/confirm`).expect(200);

      const { body } = await request(http)
        .post(`/imports/runs/${result.runId}/confirm`)
        .expect(409);
      expect(body.error.message).toContain("already been applied");
    });

    it("rejects a file with no column for the code", async () => {
      const file = await sheet(["Name", "Division"], [["x", "Acme Frozen"]]);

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

    it("needs attention for a client code that does not exist", async () => {
      const file = await sheet(
        ["Client code", "Product code", "Client price"],
        [["C-NOPE-001", "BAKE0003", "5.00"]],
      );

      const result = await preview("approvedProducts", file);

      expect(result.rows[0]).toMatchObject({
        verdict: "needsAttention",
        reason: "Unknown client code C-NOPE-001",
      });
    });
  });

  describe("orders", () => {
    it("needs attention for an unknown reference, because imports never create orders", async () => {
      const file = await sheet(
        ["Order reference", "SO number"],
        [["AC-000001", "SO-91001"]],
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
        [[placed.reference, "SO-91002"]],
      );

      const result = await preview("orders", file);

      expect(result.rows[0]!.changes).toContainEqual({
        field: "Status",
        from: "Placed",
        to: "Acknowledged",
      });
    });
  });

  describe("history", () => {
    it("lists past imports with who ran them and what happened", async () => {
      const { body } = await request(http)
        .get("/imports/history?kind=products")
        .expect(200);

      expect(body.length).toBeGreaterThan(0);
      expect(body[0]).toMatchObject({ kind: "products", by: "Sam Carter" });
    });
  });
});
