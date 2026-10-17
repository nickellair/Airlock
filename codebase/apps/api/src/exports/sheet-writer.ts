import ExcelJS from "exceljs";
import type { ExportFormat } from "@app/contracts";

/** A cell. Numbers stay numbers so Excel can sum a column of prices. */
export type Cell = string | number;

/**
 * Writing rows out as .xlsx or .csv.
 *
 * Money goes out as a plain number rather than "AED 2.56": the spec asks for
 * plain numbers in AED, and a string would stop Excel adding a column up and
 * would come back through the importer as text to be re-parsed.
 */
export async function writeSheet(
  format: ExportFormat,
  sheetName: string,
  header: string[],
  rows: Cell[][],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  // Excel refuses sheet names over 31 characters or containing []:*?/\
  const worksheet = workbook.addWorksheet(sheetName.slice(0, 31).replace(/[[\]:*?/\\]/g, " "));

  worksheet.addRow(header);
  worksheet.getRow(1).font = { bold: true };
  for (const row of rows) worksheet.addRow(row);

  // Enough width to read without clicking into a cell.
  worksheet.columns.forEach((column, index) => {
    const longest = Math.max(
      header[index]?.length ?? 0,
      ...rows.map((row) => String(row[index] ?? "").length),
    );
    column.width = Math.min(Math.max(longest + 2, 10), 48);
  });

  const buffer =
    format === "csv"
      ? await workbook.csv.writeBuffer()
      : await workbook.xlsx.writeBuffer();

  return Buffer.from(buffer);
}

/** Fils to a plain AED number, e.g. 256 -> 2.56. */
export function aedNumber(fils: number): number {
  return Number((fils / 100).toFixed(2));
}

/** "11 Oct 2026, 10:42" — a sign-in needs the time, not just the day. */
export function readableDateTime(value: Date | string | null | undefined): string {
  if (!value) return "";

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Dubai",
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** "11 Oct 2026", which is what the spec asks a date to look like. */
export function readableDate(value: Date | string | null | undefined): string {
  if (!value) return "";

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dubai",
  }).format(typeof value === "string" ? new Date(value) : value);
}
