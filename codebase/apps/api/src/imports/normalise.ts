/**
 * Cleaning the values Acme's spreadsheets actually contain.
 *
 * These rules are not cosmetic. They were first written for the seed
 * generator (scripts/build-fixtures.mjs) against Acme's real price sheet, and
 * the importer has to reproduce them exactly — otherwise re-importing the very
 * file the database was built from would show every row as "Updated", which
 * makes the preview useless and the diff untrustworthy. A test pins that.
 *
 * The spec's promise is that imports are forgiving: any column order, extra
 * columns ignored, spaces trimmed, case ignored, "1x20kg" = "1 x 20kg",
 * prices with or without "AED".
 */

/**
 * Collapse runs of whitespace and trim. The first thing every value gets.
 *
 * Anything that is not a primitive reads as empty rather than being
 * stringified — a spreadsheet cell holding an error or an object should make
 * its row need attention, not import as "[object Object]".
 */
export function cleanText(value: unknown): string {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return "";
}

/**
 * Acme's sheets prefix product names with source markers: "#", "R#", "$",
 * "NA ". They are bookkeeping for whoever maintains the sheet, not part of
 * the name a client sees.
 */
export function cleanProductName(value: unknown): string {
  return cleanText(cleanText(value).replace(/^(?:#+\s*|R#\s*|\$\s*|NA\s+)+/i, ""));
}

/** "1X20KG" -> "1 x 20kg". Display only; comparison uses packingKey. */
export function formatPacking(value: unknown): string {
  const raw = cleanText(value);
  if (!raw) return "";

  return raw
    .replace(/(\d+)[Xx](\d+)/g, "$1 x $2")
    .replace(/GMS\b/gi, "g")
    .replace(/GM\b/gi, "g")
    .replace(/ML\b/gi, "ml")
    .replace(/LTR\b/gi, "L")
    .replace(/GLN\b/gi, "gal")
    .replace(/KG\b/gi, "kg")
    .replace(/PCS\b/gi, "pcs")
    .trim();
}

/**
 * The comparison key for a packing string.
 *
 * "1X20KG", "1 x 20kg" and "1 × 20 KG" are the same packing written three
 * ways, and a per-client override should only be stored when the value really
 * differs from the product's own.
 */
export function packingKey(value: unknown): string {
  return formatPacking(value).toLowerCase().replace(/[×x\s]/g, "");
}

const UNIT_MAP: Record<string, string> = {
  CASE: "case",
  PC: "piece",
  PCS: "piece",
  KG: "kg",
  BAG: "bag",
  TIN: "tin",
  BLOCK: "block",
  BOTTLE: "bottle",
  PAIL: "pail",
  CARTON: "case",
};

/** The REMARKS column is the unit a client orders in. */
export function normaliseUnit(value: unknown): string {
  const raw = cleanText(value).toUpperCase();

  // "MINIMUM 10PC" is a minimum-quantity note that landed in the unit column,
  // not the name of a unit.
  if (raw.startsWith("MINIMUM")) return "piece";

  return UNIT_MAP[raw] ?? raw.toLowerCase() ?? "case";
}

/** Some REMARKS cells carry a real minimum, e.g. "MINIMUM 10PC". */
export function parseMoq(value: unknown): number | undefined {
  const match = cleanText(value).toUpperCase().match(/MINIMUM\s*(\d+)/);
  if (!match) return undefined;

  const quantity = Number(match[1]);
  return Number.isInteger(quantity) && quantity > 1 ? quantity : undefined;
}

/**
 * A spreadsheet price to integer fils, or null when the cell is not a price.
 *
 * Null rather than zero: a missing price is a row that needs attention, and
 * silently importing it as free is the worst possible reading of a blank cell.
 * Acme's real sheet carries values like 2.5646551724137931, which the spec says
 * to round to two decimals — which is what fils are.
 */
export function parsePriceFils(value: unknown): number | null {
  const raw = cleanText(value).replace(/aed/gi, "").replace(/,/g, "").trim();
  if (!raw) return null;

  const amount = Number.parseFloat(raw.replace(/[^\d.-]/g, ""));
  if (!Number.isFinite(amount) || amount < 0) return null;

  return Math.round(amount * 100);
}

/** A whole number from a cell, or null. Used for MOQ and quantities. */
export function parseInteger(value: unknown): number | null {
  const raw = cleanText(value);
  if (!raw) return null;

  const parsed = Number.parseInt(raw.replace(/[^\d-]/g, ""), 10);
  return Number.isInteger(parsed) ? parsed : null;
}

/**
 * The key a header cell is matched on: lower case, no spaces, no punctuation.
 *
 * Acme's own file proves why this has to be loose — one tab heads the code
 * column "ACME PRODUCT CODE" and the next heads it "CODE", and one of them has
 * a trailing space.
 */
export function headerKey(value: unknown): string {
  return cleanText(value).toLowerCase().replace(/[^a-z0-9]/g, "");
}
