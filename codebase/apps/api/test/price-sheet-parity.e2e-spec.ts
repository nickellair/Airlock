import fs from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  cleanProductName,
  formatPacking,
  normaliseUnit,
  packingKey,
  parsePriceFils,
} from "../src/imports/normalise.js";
import { readSheet, readWorkbook } from "../src/imports/workbook.js";
import { prisma } from "./prisma-test-client.js";

/**
 * The importer must reproduce what the seed produced.
 *
 * The fixture generator (scripts/build-fixtures.mjs) writes this file and
 * builds the database from the same data.
 * If the importer cleans a value even slightly differently, re-importing it
 * would mark every row "Updated" — a preview full of changes that are not
 * changes, which makes the whole diff untrustworthy. This is the test that
 * stops the two sets of rules drifting apart.
 */
const PRICE_SHEET_COLUMNS = {
  code: ["CODE", "ACME PRODUCT CODE", "PRODUCT CODE"],
  name: ["PRODUCT", "PRODUCT NAME", "DESCRIPTION"],
  packing: ["UOM", "PACKING"],
  price: ["PRICE", "PRICE AS PER UOM", "CLIENT PRICE"],
  unit: ["REMARKS", "UNIT"],
} as const;

describe("the sample price sheet", () => {
  it("parses into the values already in the database", async () => {
    const file = await fs.readFile(
      path.resolve(import.meta.dirname, "../scripts/data/CUSTOMER SAMPLE.xlsx"),
    );
    const workbook = await readWorkbook(file, "CUSTOMER SAMPLE.xlsx");

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      "COPPER POT KITCHEN",
      "SALTWATER FISH BAR",
      "HARBOUR LANE CAFE",
    ]);

    const copperPot = readSheet(workbook.worksheets[0]!, PRICE_SHEET_COLUMNS, [
      "code",
      "price",
    ]);

    expect(copperPot.missing).toEqual([]);
    expect(copperPot.rows).toHaveLength(195);

    // Every product in the sheet exists, and its cleaned name and packing are
    // exactly what the seed wrote.
    const codes = copperPot.rows.map((row) => row.values.code!);
    const products = await prisma.product.findMany({
      where: { code: { in: codes } },
    });
    const byCode = new Map(products.map((product) => [product.code, product]));

    expect(byCode.size).toBe(codes.length);

    for (const row of copperPot.rows) {
      const product = byCode.get(row.values.code!)!;

      expect(cleanProductName(row.values.name), product.code).toBe(product.name);
      expect(packingKey(row.values.packing), product.code).toBe(
        packingKey(product.packing),
      );
      expect(normaliseUnit(row.values.unit), product.code).toBe(product.unit);
    }
  });

  it("prices every line to the fils already stored for that client", async () => {
    const file = await fs.readFile(
      path.resolve(import.meta.dirname, "../scripts/data/CUSTOMER SAMPLE.xlsx"),
    );
    const workbook = await readWorkbook(file, "CUSTOMER SAMPLE.xlsx");
    const sheet = readSheet(workbook.worksheets[0]!, PRICE_SHEET_COLUMNS, []);

    const client = await prisma.client.findFirstOrThrow({
      where: { name: "Copper Pot Kitchen" },
      include: { approved: { include: { product: true } } },
    });
    const byCode = new Map(
      client.approved.map((row) => [row.product.code, row.clientPriceFils]),
    );

    for (const row of sheet.rows) {
      const stored = byCode.get(row.values.code!);
      expect(stored, row.values.code).toBeDefined();
      expect(parsePriceFils(row.values.price), row.values.code).toBe(stored);
    }
  });

  /** The header differs between tabs in this very file. */
  it("resolves each tab's columns separately", async () => {
    const file = await fs.readFile(
      path.resolve(import.meta.dirname, "../scripts/data/CUSTOMER SAMPLE.xlsx"),
    );
    const workbook = await readWorkbook(file, "CUSTOMER SAMPLE.xlsx");

    for (const sheet of workbook.worksheets) {
      const read = readSheet(sheet, PRICE_SHEET_COLUMNS, ["code", "name", "price"]);
      expect(read.missing, sheet.name).toEqual([]);
      expect(read.rows.length, sheet.name).toBeGreaterThan(50);
    }
  });

  it("formats packing the way the catalogue already shows it", () => {
    expect(formatPacking("1X1KG")).toBe("1 x 1kg");
  });
});
