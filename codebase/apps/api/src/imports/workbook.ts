import { Readable } from "node:stream";
import { BadRequestException } from "@nestjs/common";
import ExcelJS from "exceljs";
import { cleanText, headerKey } from "./normalise.js";

/**
 * Reading an uploaded .xlsx or .csv into rows keyed by meaning, not position.
 *
 * Columns are resolved per sheet rather than per file, because Acme's own price
 * sheet heads the same column "ACME PRODUCT CODE" on one tab and "CODE" on the
 * next — with a trailing space on a third. Position cannot be relied on
 * either, since the spec promises any column order works.
 */
export interface SheetRow {
  /** The 1-based row number in the sheet, so a reason can name it. */
  number: number;
  /** Values by field name, already trimmed. Missing columns are "". */
  values: Record<string, string>;
}

export interface Sheet {
  name: string;
  rows: SheetRow[];
  /** Field names the sheet did not carry, for a "column missing" reason. */
  missing: string[];
}

/** Field name to the header spellings that mean it. */
export type ColumnAliases = Record<string, readonly string[]>;

export async function readWorkbook(
  file: Buffer,
  fileName: string,
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();

  try {
    if (fileName.toLowerCase().endsWith(".csv")) {
      // One sheet named after the file, so CSV and Excel read the same way.
      await workbook.csv.read(Readable.from(file));
      const sheet = workbook.worksheets.at(0);
      if (sheet) sheet.name = fileName.replace(/\.csv$/i, "");
    } else {
      await workbook.xlsx.load(file as unknown as ArrayBuffer);
    }
  } catch {
    throw new BadRequestException({
      code: "invalid_request",
      message: "That file could not be read. Upload an .xlsx or .csv file.",
    });
  }

  if (workbook.worksheets.length === 0) {
    throw new BadRequestException({
      code: "invalid_request",
      message: "That file has no sheets in it.",
    });
  }

  return workbook;
}

/**
 * Turn one worksheet into rows keyed by field name.
 *
 * Blank rows are dropped rather than reported: a spreadsheet picks up trailing
 * empties by accident all the time, and "row 204 is empty" is noise nobody
 * can act on. Extra columns are ignored, as the spec promises.
 */
export function readSheet(
  sheet: ExcelJS.Worksheet,
  aliases: ColumnAliases,
  required: readonly string[] = [],
): Sheet {
  const header = sheet.getRow(1);
  const columnOf = new Map<string, number>();

  header.eachCell({ includeEmpty: false }, (cell, column) => {
    const key = headerKey(cellText(cell));

    for (const [field, spellings] of Object.entries(aliases)) {
      if (columnOf.has(field)) continue;
      if (spellings.some((spelling) => headerKey(spelling) === key)) {
        columnOf.set(field, column);
      }
    }
  });

  const missing = required.filter((field) => !columnOf.has(field));
  const rows: SheetRow[] = [];

  sheet.eachRow({ includeEmpty: false }, (row, number) => {
    if (number === 1) return;

    const values: Record<string, string> = {};
    let hasValue = false;

    for (const field of Object.keys(aliases)) {
      const column = columnOf.get(field);
      const text = column ? cellText(row.getCell(column)) : "";
      values[field] = text;
      if (text) hasValue = true;
    }

    if (hasValue) rows.push({ number, values });
  });

  return { name: sheet.name, rows, missing };
}

/**
 * A cell's text, whatever the cell happens to hold.
 *
 * Numbers must not go through `toString()` on a formatted value: a price cell
 * may render as "AED 2.56" while the underlying number is 2.5646551724, and
 * the raw number is the one worth keeping.
 */
function cellText(cell: ExcelJS.Cell): string {
  const value = cell.value;

  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return cleanText(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value instanceof Date) return value.toISOString();

  if (typeof value === "object") {
    // A formula cell carries its computed result; a hyperlink and rich text
    // both carry the text that was displayed.
    if ("result" in value) {
      const result = value.result;
      return typeof result === "number" || typeof result === "string"
        ? cleanText(String(result))
        : "";
    }
    if ("richText" in value) {
      return cleanText(value.richText.map((part) => part.text).join(""));
    }
    if ("text" in value) return cleanText(String(value.text));
  }

  // An error cell (#N/A, #REF!) and anything else unrecognised read as empty,
  // which makes the row need attention rather than importing "[object Object]".
  return "";
}
