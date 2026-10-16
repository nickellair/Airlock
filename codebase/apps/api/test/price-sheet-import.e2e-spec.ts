import fs from "node:fs/promises";
import path from "node:path";
import { Logger } from "nestjs-pino";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ImportPreview } from "@app/contracts";
import { AppModule } from "../src/app.module.js";
import { ApiExceptionFilter } from "../src/common/errors/api-exception.filter.js";
import { prisma } from "./prisma-test-client.js";

const FILE = path.resolve(
  import.meta.dirname,
  "../scripts/data/CUSTOMER SAMPLE.xlsx",
);

/**
 * Acme's own price sheet, end to end.
 *
 * This is the file the database was seeded from, so re-importing it is the
 * sharpest test the importer has: every row should come back "no change". A
 * single rounding or trimming difference would show up here as hundreds of
 * spurious updates.
 */
describe("Acme's price-sheet import", () => {
  let app: INestApplication<App>;
  let http: App;
  const runIds: string[] = [];
  let file: Buffer;

  beforeAll(async () => {
    file = await fs.readFile(FILE);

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

  async function preview(mapping?: Record<string, string>): Promise<ImportPreview> {
    const call = request(http)
      .post("/imports/priceSheet/preview")
      .attach("file", file, "CUSTOMER SAMPLE.xlsx");

    if (mapping) call.field("mapping", JSON.stringify(mapping));

    const { body } = await call.expect(200);
    runIds.push(body.runId);
    return body;
  }

  it("matches each tab to a client by name", async () => {
    const result = await preview();

    expect(result.sheets).toEqual([
      { sheet: "COPPER POT KITCHEN", clientCode: "C-CPK-001", matchedBy: "name", rowCount: 195 },
      { sheet: "SALTWATER FISH BAR", clientCode: "C-SFB-001", matchedBy: "name", rowCount: 59 },
      // The tab the spec's "confirm which client each tab belongs to" exists
      // for: Acme's file carries a client that was never created.
      { sheet: "HARBOUR LANE CAFE", clientCode: null, matchedBy: "none", rowCount: 66 },
    ]);
  });

  it("reports the seeded prices as no change", async () => {
    const result = await preview();

    // 254 rows are already in the database, to the fil. Four come back as
    // updates, and they are a correction rather than a drift: Saltwater Fish Bar orders four
    // products in a different unit from the catalogue's own (BAKE0072 is "PC"
    // on their tab against a "case" product), which the schema says to record
    // as a per-client override. The seed did not record them. See the note on
    // ApprovedProduct.unit.
    expect(result.counts.new).toBe(0);
    expect(result.counts.updated).toBe(4);
    expect(result.counts.unchanged).toBe(250);
  });

  /**
   * Acme's sheet carries the minimum inside the REMARKS cell — "MINIMUM 10PC"
   * — because it has no MOQ column. Reading only a dedicated column wiped
   * five of Copper Pot Kitchen's minimums on re-import.
   */
  it("keeps a minimum written into the remarks column", async () => {
    const result = await preview();

    const everest = result.rows.find((row) => row.label.includes("EVE0003"));
    expect(everest?.verdict).toBe("unchanged");
  });

  it("asks which client the unmatched tab belongs to, rather than guessing", async () => {
    const result = await preview();

    expect(result.counts.needsAttention).toBe(66);

    const orphan = result.rows.find((row) => row.sheet === "HARBOUR LANE CAFE");
    expect(orphan?.reason).toBe(
      'Choose which client the "HARBOUR LANE CAFE" tab belongs to',
    );
  });

  it("takes an assignment and prices that tab against the chosen client", async () => {
    const result = await preview({ "HARBOUR LANE CAFE": "C-SFB-001" });

    const sheet = result.sheets?.find((entry) => entry.sheet === "HARBOUR LANE CAFE");
    expect(sheet).toMatchObject({ clientCode: "C-SFB-001", matchedBy: "chosen" });

    // Those 66 rows are now real work rather than reasons.
    expect(result.counts.needsAttention).toBeLessThan(66);
    expect(result.counts.new + result.counts.updated).toBeGreaterThan(0);
  });

  it("lets a tab be excluded on purpose with an empty assignment", async () => {
    const result = await preview({ "COPPER POT KITCHEN": "" });

    const sheet = result.sheets?.find((entry) => entry.sheet === "COPPER POT KITCHEN");
    expect(sheet).toMatchObject({ clientCode: null, matchedBy: "chosen" });
    expect(result.counts.needsAttention).toBe(195 + 66);
  });

  it("writes nothing while previewing, however many times", async () => {
    const before = await prisma.approvedProduct.count();
    await preview();
    await preview({ "HARBOUR LANE CAFE": "C-SFB-001" });

    expect(await prisma.approvedProduct.count()).toBe(before);
  });
});
