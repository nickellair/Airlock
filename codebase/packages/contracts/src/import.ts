import { z } from "zod";

/**
 * Importing spreadsheets, in two phases.
 *
 * Upload and preview save nothing: rows are sorted into groups with counts,
 * and Acme decides whether to go ahead. Confirm then applies exactly what was
 * previewed. The two halves are separate requests joined by a run id, which
 * is also the import history the spec asks for.
 *
 * The cardinal rule: **imports never delete anything.** Removing is always
 * done on screen, on purpose. Every importer here adds or updates and nothing
 * else.
 */
export const importKindSchema = z.enum([
  "products",
  "clients",
  "addresses",
  "approvedProducts",
  "orders",
  "priceSheet",
  /** Files rather than rows: see photo.ts for the shape its preview takes. */
  "photos",
]);
export type ImportKind = z.infer<typeof importKindSchema>;

/**
 * What will happen to one row.
 *
 * "needsAttention" rows are skipped, never guessed at. The spec's examples are
 * the shape a reason should take: "Price is missing", "Unknown client code
 * C-CPK-002", "Email already used by another client".
 */
export const importVerdictSchema = z.enum([
  "new",
  "updated",
  "unchanged",
  "needsAttention",
]);
export type ImportVerdict = z.infer<typeof importVerdictSchema>;

export interface ImportChange {
  field: string;
  from: string;
  to: string;
}

export interface ImportRowPreview {
  /** The worksheet, for files with a tab per client. */
  sheet: string;
  /** 1-based row number in that sheet, so a reason can name it. */
  row: number;
  verdict: ImportVerdict;
  /** What this row is, e.g. "BAKE0003 · PANTRY CORN FLOUR IN PKT". */
  label: string;
  /** Present on needsAttention, and the only thing the row gets. */
  reason?: string;
  /** Worth a second look but not a blocker, e.g. a price that fell 90%. */
  warning?: string;
  changes: ImportChange[];
}

export interface ImportCounts {
  new: number;
  updated: number;
  unchanged: number;
  needsAttention: number;
}

export interface ImportPreview {
  runId: string;
  kind: ImportKind;
  fileName: string;
  counts: ImportCounts;
  rows: ImportRowPreview[];
  /** Only for a file with a tab per client. See SheetAssignment. */
  sheets?: SheetAssignment[];
}

/**
 * Which client one tab of Acme's price sheet belongs to.
 *
 * The spec says Acme confirms this in the preview rather than the import
 * guessing silently, and the sample file shows why: it has a "HARBOUR LANE
 * CAFE" tab and no such client exists. A tab nobody assigns is skipped, not
 * invented.
 */
export interface SheetAssignment {
  sheet: string;
  /** The client code this tab was matched or assigned to, if any. */
  clientCode: string | null;
  /** How it got that code, so the preview can say "we guessed this". */
  matchedBy: "name" | "chosen" | "none";
  rowCount: number;
}

/**
 * Re-previewing a price sheet with the tabs assigned by hand.
 *
 * Sent as a map of sheet name to client code; a sheet left out keeps its
 * automatic match, and a sheet mapped to an empty string is deliberately
 * excluded.
 */
export const priceSheetMappingSchema = z.record(z.string(), z.string());
export type PriceSheetMapping = z.infer<typeof priceSheetMappingSchema>;

export interface ImportResult {
  runId: string;
  added: number;
  updated: number;
  skipped: number;
}

export interface ImportRunSummary {
  id: string;
  kind: ImportKind;
  fileName: string;
  status: "previewed" | "applied" | "discarded";
  by: string;
  at: string;
  added: number;
  updated: number;
  skipped: number;
}

/**
 * A price that moves by more than this in either direction is flagged in the
 * preview: "AED 172 → AED 17.20. Typo?". It does not block the row — Acme may
 * genuinely have renegotiated — it just refuses to let a misplaced decimal
 * point through unnoticed.
 */
export const PRICE_CHANGE_WARNING_RATIO = 0.2;

export function isSuspiciousPriceChange(
  fromFils: number,
  toFils: number,
): boolean {
  if (fromFils <= 0) return false;
  return Math.abs(toFils - fromFils) / fromFils > PRICE_CHANGE_WARNING_RATIO;
}
