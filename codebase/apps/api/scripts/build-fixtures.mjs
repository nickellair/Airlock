/**
 * Writes the seed data and the sample price sheet from the food pack's
 * generator.
 *
 *   pnpm --filter api fixtures
 *
 * The output is deterministic: the same pack gives the same seed files, so a
 * diff in prisma/seed-data/ always means the pack changed. The workbook is
 * rewritten only when one of its cells changes. ACME_FIXTURE_DATE moves the
 * day order dates count back from (YYYY-MM-DD); leave it unset for the pinned
 * default.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import { generate, generatePriceSheet } from "../../../packs/food/generate.mjs";

const SEED_DATA = path.resolve(import.meta.dirname, "../prisma/seed-data");

const options = { anchorDate: process.env.ACME_FIXTURE_DATE };
const data = generate(options);

mkdirSync(SEED_DATA, { recursive: true });
for (const [name, records] of Object.entries(data)) {
  writeFileSync(path.join(SEED_DATA, `${name}.json`), `${JSON.stringify(records, null, 2)}\n`);
  console.log(`  ${name.padEnd(10)} ${String(records.length).padStart(5)}`);
}
console.log(`Written to ${path.relative(process.cwd(), SEED_DATA)}`);

// The sample price sheet: the same ranges, as the workbook a distributor
// would send.
const SHEET = path.resolve(import.meta.dirname, "data/CUSTOMER SAMPLE.xlsx");
const tabs = generatePriceSheet(options);
for (const tab of tabs) {
  console.log(`  ${tab.name.padEnd(20)} ${String(tab.rows.length).padStart(4)} rows`);
}

/** What the file on disk holds, in the same shape as the generated tabs. */
async function tabsOnDisk() {
  if (!existsSync(SHEET)) return null;
  const existing = new ExcelJS.Workbook();
  await existing.xlsx.readFile(SHEET);
  return existing.worksheets.map((sheet) => {
    const [header, ...rows] = sheet.getSheetValues().slice(1).map((row) => row.slice(1));
    return { name: sheet.name, header, rows };
  });
}

// An .xlsx is a zip, and a zip stamps the time it was written, so the same
// cells never give the same bytes twice. Writing only when a cell differs is
// what keeps a regeneration from showing up in git as a change.
if (JSON.stringify(await tabsOnDisk()) === JSON.stringify(tabs)) {
  console.log(`Unchanged: ${path.relative(process.cwd(), SHEET)}`);
} else {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "airlock food pack";
  workbook.created = new Date("2026-01-01T00:00:00.000Z");
  workbook.modified = workbook.created;
  for (const tab of tabs) {
    const sheet = workbook.addWorksheet(tab.name);
    sheet.addRow(tab.header);
    sheet.addRows(tab.rows);
  }
  mkdirSync(path.dirname(SHEET), { recursive: true });
  await workbook.xlsx.writeFile(SHEET);
  console.log(`Written to ${path.relative(process.cwd(), SHEET)}`);
}
