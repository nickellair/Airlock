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
  }[] = [];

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
    for (const row of prices) {
      await prisma.approvedProduct.update({
        where: {
          clientId_productId: {
            clientId: row.clientId,
            productId: row.productId,
          },
        },
        data: { clientPriceFils: row.clientPriceFils },
      });
    }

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

      prices.push(
        ...(await prisma.approvedProduct.findMany({
          where: { product: { code: "BAKE0003" } },
          select: { clientId: true, productId: true, clientPriceFils: true },
        })),
      );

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
