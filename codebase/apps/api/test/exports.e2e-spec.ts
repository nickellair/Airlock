import type { INestApplication } from "@nestjs/common";
import ExcelJS from "exceljs";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ImportPreview } from "@app/contracts";
import { readFixtures } from "../prisma/seed/fixtures.js";
import { prisma } from "./prisma-test-client.js";
import { startApp } from "./test-app.js";

/** Counts come from the fixtures; see the note in read-api.e2e-spec.ts. */
const fixtures = readFixtures();
const catalogueRows = fixtures.products.length + 1; // Products plus the header.
/**
 * A filter that narrows the catalogue. Not a division: every seeded product
 * is Acme Gourmet since Acme Pantry was folded into it (11 Dec 2026).
 */
const category = fixtures.products[0]!.category;
const categoryRows =
  fixtures.products.filter((product) => product.category === category).length + 1;

describe("exports", () => {
  let app: INestApplication<App>;
  let http: App;
  const runIds: string[] = [];

  beforeAll(async () => {
    // Not a test of authentication: see test-app.ts.
    ({ app, http } = await startApp());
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

  /**
   * The list screens drop a filter they cannot read rather than refusing the
   * request — see list-query.ts. An export of "this view" has to behave the
   * same way, or a stale bookmark that the order book shrugs at becomes a
   * 500 the moment somebody exports it.
   */
  describe("a filter value the screen would ignore", () => {
    it("is ignored here too, rather than reaching the database", async () => {
      // "Placed" is not the enum; the enum is lowercase.
      const { file } = await download(
        "/exports/orders?scope=view&status=Placed",
      );
      expect(await rowsOf(file)).toHaveLength(7); // 6 orders plus the header.
    });

    it("still applies the ones it can read", async () => {
      const { file } = await download(
        "/exports/orders?scope=view&status=delivered",
      );
      const rows = await rowsOf(file);

      expect(rows.length).toBeGreaterThan(1);
      expect(rows.length).toBeLessThan(7);
      // Status sits after the reference, the SO number, Client and Branch.
      for (const row of rows.slice(1)) expect(row[4]).toBe("delivered");
    });

    it("ignores an unreadable record status on the catalogue", async () => {
      const { file } = await download(
        "/exports/products?scope=view&status=Active",
      );
      expect(await rowsOf(file)).toHaveLength(catalogueRows);
    });
  });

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
    expect(rows).toHaveLength(catalogueRows);

    // A price must be a number, not "AED 2.56": Excel has to be able to sum it.
    const price = rows[1]![6];
    expect(typeof price).toBe("number");
  });

  it("repeats the screen's filters for this view, and ignores them for everything", async () => {
    const filter = `category=${encodeURIComponent(category)}`;
    const view = await download(`/exports/products?scope=view&${filter}`);
    const all = await download(`/exports/products?scope=all&${filter}`);

    expect(await rowsOf(view.file)).toHaveLength(categoryRows);
    expect(categoryRows).toBeLessThan(catalogueRows);
    expect(await rowsOf(all.file)).toHaveLength(catalogueRows);
  });

  it("writes a readable date and one row per item on the item export", async () => {
    const { file } = await download("/exports/orderItems");
    const rows = await rowsOf(file);
    const lines = await prisma.orderLine.count();

    expect(rows).toHaveLength(lines + 1);
    // Placed sits after the reference, the SO number, Client and Status.
    expect(String(rows[1]![4])).toMatch(/^\d{1,2} \w{3} \d{4}$/);
  });

  it("exports CSV when asked", async () => {
    const response = await request(http)
      .get("/exports/clients?format=csv")
      .expect(200);

    expect(response.headers["content-type"]).toContain("text/csv");
    expect(response.text).toContain("Client code");
    expect(response.text).toContain("TST-B-0001");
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

      expect(preview.counts.unchanged).toBe(fixtures.products.length);
      expect(preview.counts.updated).toBe(0);
      expect(preview.counts.needsAttention).toBe(0);
    });

    it("survives clients", async () => {
      const preview = await reimport("clients", "/exports/clients");

      expect(preview.counts.unchanged).toBe(fixtures.clients.length);
      expect(preview.counts.needsAttention).toBe(0);
    });

    it("survives delivery addresses", async () => {
      const preview = await reimport("addresses", "/exports/addresses");

      expect(preview.counts.unchanged).toBe(
        fixtures.clients.reduce((total, client) => total + client.addresses.length, 0),
      );
      expect(preview.counts.needsAttention).toBe(0);
    });

    it("survives approved products and prices", async () => {
      const preview = await reimport("approvedProducts", "/exports/approvedProducts");

      expect(preview.counts.unchanged).toBe(fixtures.approved.length);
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

  /**
   * The last step of every import: "Download skipped rows to fix and
   * re-upload." So the file has to come back in the columns the importer
   * accepts, carrying what was actually typed rather than a parsed version
   * of it — a row that needs attention is one that produced no parsed
   * version at all.
   */
  describe("skipped rows", () => {
    async function previewWithBadRows() {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Sheet1");
      worksheet.addRow([
        "Code", "Name", "Division", "Category", "Packing",
        "Unit", "Base price", "MOQ", "Status",
      ]);
      // Good.
      worksheet.addRow([
        "ZZEXP001", "EXPORT TEST PRODUCT", "Acme Gourmet", "Sauces",
        "12 x 1kg", "case", "48.00", "", "active",
      ]);
      // A division nobody has heard of.
      worksheet.addRow([
        "ZZEXP002", "WRONG DIVISION", "Acme Atlantis", "Sauces",
        "12 x 1kg", "case", "48.00", "", "active",
      ]);
      // No price at all.
      worksheet.addRow([
        "ZZEXP003", "NO PRICE", "Acme Gourmet", "Sauces",
        "6 x 2kg", "case", "", "4", "active",
      ]);

      const { body } = await request(http)
        .post("/imports/products/preview")
        .attach("file", Buffer.from(await workbook.xlsx.writeBuffer()), "bad.xlsx")
        .expect(200);

      runIds.push(body.runId);
      return body as ImportPreview;
    }

    it("writes the skipped rows back in the template's own columns", async () => {
      const preview = await previewWithBadRows();
      expect(preview.counts.needsAttention).toBe(2);

      const { file, name } = await download(
        `/exports/runs/${preview.runId}/skipped`,
      );
      const rows = await rowsOf(file);

      expect(name).toMatch(/^airlock-skipped-rows-\d{4}-\d{2}-\d{2}\.xlsx$/);
      expect(rows[0]).toEqual([
        "Code", "Name", "Division", "Category", "Packing",
        "Unit", "Base price", "MOQ", "Status", "Reason",
      ]);

      // Only the two that need attention, with the cells as they were typed.
      expect(rows).toHaveLength(3);
      expect(rows[1]!.slice(0, 3)).toEqual([
        "ZZEXP002", "WRONG DIVISION", "Acme Atlantis",
      ]);
      expect(String(rows[1]![9])).toContain("Acme Atlantis");
      expect(rows[2]![0]).toBe("ZZEXP003");
      expect(String(rows[2]![9]).toLowerCase()).toContain("price");
    });

    /**
     * The point of the round trip: the Reason column is an extra the
     * importer ignores, so a corrected file goes straight back in without
     * anyone having to delete it first.
     */
    it("re-imports once the rows are corrected, Reason column and all", async () => {
      const preview = await previewWithBadRows();
      const { file } = await download(`/exports/runs/${preview.runId}/skipped`);

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(file as unknown as ArrayBuffer);
      const worksheet = workbook.worksheets[0]!;
      worksheet.getRow(2).getCell(3).value = "Acme Gourmet"; // a real division
      worksheet.getRow(3).getCell(7).value = "12.50"; // the missing price

      const { body } = await request(http)
        .post("/imports/products/preview")
        .attach(
          "file",
          Buffer.from(await workbook.xlsx.writeBuffer()),
          "corrected.xlsx",
        )
        .expect(200);

      runIds.push(body.runId);
      expect((body as ImportPreview).counts).toMatchObject({
        new: 2,
        needsAttention: 0,
      });
    });

    it("has nothing to say about a run that does not exist", async () => {
      await request(http).get("/exports/runs/nope/skipped").expect(404);
    });
  });
});
