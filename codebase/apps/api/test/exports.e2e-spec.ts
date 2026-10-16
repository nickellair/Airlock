import { Logger } from "nestjs-pino";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import ExcelJS from "exceljs";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ImportPreview } from "@app/contracts";
import { AppModule } from "../src/app.module.js";
import { ApiExceptionFilter } from "../src/common/errors/api-exception.filter.js";
import { prisma } from "./prisma-test-client.js";

describe("exports", () => {
  let app: INestApplication<App>;
  let http: App;
  const runIds: string[] = [];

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
    await prisma.importRun.deleteMany({ where: { id: { in: runIds } } });
    await app.close();
    await prisma.$disconnect();
  });

  /**
   * Supertest parses a response as JSON or text unless told otherwise, and a
   * spreadsheet is neither — without this the body arrives as mangled text
   * and exceljs reports a corrupt zip.
   */
  function binaryParser(
    response: NodeJS.ReadableStream & { setEncoding?: (encoding: string) => void },
    callback: (error: Error | null, body: Buffer) => void,
  ): void {
    const chunks: Buffer[] = [];
    response.setEncoding?.("binary");
    response.on("data", (chunk: string) => chunks.push(Buffer.from(chunk, "binary")));
    response.on("end", () => callback(null, Buffer.concat(chunks)));
  }

  async function download(path: string): Promise<{ file: Buffer; name: string }> {
    const response = await request(http)
      .get(path)
      .buffer(true)
      .parse(binaryParser as never)
      .expect(200);

    const disposition = String(response.headers["content-disposition"]);

    return {
      file: response.body as Buffer,
      name: /filename="([^"]+)"/.exec(disposition)?.[1] ?? "",
    };
  }

  async function rowsOf(file: Buffer): Promise<unknown[][]> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(file as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0]!;

    const rows: unknown[][] = [];
    sheet.eachRow((row) => {
      rows.push((row.values as unknown[]).slice(1));
    });
    return rows;
  }

  it("names the file the way the spec spells it", async () => {
    const { name } = await download("/exports/orders");
    expect(name).toMatch(/^airlock-orders-\d{4}-\d{2}-\d{2}\.xlsx$/);
  });

  it("exports the whole catalogue with money as plain numbers", async () => {
    const { file } = await download("/exports/products");
    const rows = await rowsOf(file);

    expect(rows[0]).toEqual([
      "Code", "Name", "Division", "Category", "Packing",
      "Unit", "Base price", "MOQ", "Status",
    ]);
    expect(rows).toHaveLength(224); // 223 products plus the header.

    // A price must be a number, not "AED 2.56": Excel has to be able to sum it.
    const price = rows[1]![6];
    expect(typeof price).toBe("number");
  });

  it("repeats the screen's filters for this view, and ignores them for everything", async () => {
    const view = await download("/exports/products?scope=view&division=Acme%20Gourmet");
    const all = await download("/exports/products?scope=all&division=Acme%20Gourmet");

    expect(await rowsOf(view.file)).toHaveLength(18); // 17 Gourmet plus header.
    expect(await rowsOf(all.file)).toHaveLength(224);
  });

  it("writes a readable date and one row per item on the item export", async () => {
    const { file } = await download("/exports/orderItems");
    const rows = await rowsOf(file);
    const lines = await prisma.orderLine.count();

    expect(rows).toHaveLength(lines + 1);
    expect(String(rows[1]![4])).toMatch(/^\d{1,2} \w{3} \d{4}$/);
  });

  it("exports CSV when asked", async () => {
    const response = await request(http)
      .get("/exports/clients?format=csv")
      .expect(200);

    expect(response.headers["content-type"]).toContain("text/csv");
    expect(response.text).toContain("Client code");
    expect(response.text).toContain("C-CPK-001");
  });

  it("builds a template from the same columns the importer reads", async () => {
    const { file, name } = await download("/exports/templates/products");
    const rows = await rowsOf(file);

    expect(name).toContain("products-template");
    expect(rows[0]).toEqual([
      "Code", "Name", "Division", "Category", "Packing",
      "Unit", "Base price", "MOQ", "Status",
    ]);
    expect(rows).toHaveLength(3); // Header plus the two examples.
  });

  /**
   * The promise the whole design rests on: "the columns are the same as the
   * import template, so you can export → edit in Excel → import back".
   *
   * Exporting and re-importing untouched must therefore report every row as
   * no change. If an exporter formatted a price or a packing differently from
   * the way the importer reads it, this is where it would show up.
   */
  describe("the round trip", () => {
    async function reimport(kind: string, exportPath: string) {
      const { file } = await download(exportPath);

      const { body } = await request(http)
        .post(`/imports/${kind}/preview`)
        .attach("file", file, "round-trip.xlsx")
        .expect(200);

      runIds.push(body.runId);
      return body as ImportPreview;
    }

    it("survives products", async () => {
      const preview = await reimport("products", "/exports/products");

      expect(preview.counts.unchanged).toBe(223);
      expect(preview.counts.updated).toBe(0);
      expect(preview.counts.needsAttention).toBe(0);
    });

    it("survives clients", async () => {
      const preview = await reimport("clients", "/exports/clients");

      expect(preview.counts.unchanged).toBe(2);
      expect(preview.counts.needsAttention).toBe(0);
    });

    it("survives delivery addresses", async () => {
      const preview = await reimport("addresses", "/exports/addresses");

      expect(preview.counts.unchanged).toBe(8);
      expect(preview.counts.needsAttention).toBe(0);
    });

    it("survives approved products and prices", async () => {
      const preview = await reimport("approvedProducts", "/exports/approvedProducts");

      expect(preview.counts.unchanged).toBe(254);
      expect(preview.counts.needsAttention).toBe(0);
    });

    it("survives the order book, which carries columns the import ignores", async () => {
      const preview = await reimport("orders", "/exports/orders");

      // Four seeded orders have an SO number; two do not, and a missing SO is
      // a row that needs attention rather than a silent skip.
      expect(preview.counts.unchanged).toBe(4);
      expect(preview.counts.needsAttention).toBe(2);
    });
  });
});
