import type { ImportChange, ImportKind, ImportVerdict } from "@app/contracts";
import type { PrismaService } from "../prisma/prisma.service.js";
import type { StaffContext } from "../common/staff/staff-context.js";
import type { ColumnAliases } from "./workbook.js";

/** A row that parsed cleanly, carrying everything apply needs. */
export interface ParsedRow<Values> {
  sheet: string;
  row: number;
  /** The natural key this row matches on, e.g. a product code. */
  key: string;
  /** What to show in the preview, e.g. "BAKE0003 · PANTRY CORN FLOUR". */
  label: string;
  values: Values;
}

export interface RowVerdict {
  verdict: ImportVerdict;
  changes: ImportChange[];
  reason?: string;
  warning?: string;
}

/**
 * One kind of import.
 *
 * Split into four steps so the engine can batch: every row is parsed first,
 * then one `load` fetches everything the whole file needs to diff against,
 * then each row is compared in memory. A per-row database read would turn a
 * thousand-row file into a thousand round trips, and the spec asks these to
 * handle thousands of rows.
 */
export interface Importer<Values, Loaded> {
  kind: ImportKind;
  /** Columns this importer understands, by field name to header spellings. */
  columns: ColumnAliases;
  /** Fields the sheet must carry, or the upload is rejected outright. */
  required: readonly string[];
  /** Header row and two example rows, for the downloadable template. */
  template: { header: string[]; examples: string[][] };

  /** Validate and normalise one row, or say why it needs attention. */
  parse(
    values: Record<string, string>,
  ):
    | { ok: true; key: string; label: string; values: Values }
    | { ok: false; reason: string; label: string };

  /** One batch read of the current state every row will be compared with. */
  load(prisma: PrismaService, rows: Values[]): Promise<Loaded>;

  /** Compare one row with what is stored. Pure: no database access. */
  diff(values: Values, loaded: Loaded): RowVerdict;

  /**
   * Write the rows the preview marked new or updated.
   *
   * Never deletes. Receives the values exactly as the preview showed them.
   */
  apply(
    prisma: PrismaService,
    rows: Values[],
    staff: StaffContext,
    /** The ImportRun being applied, so a history entry can point back at it. */
    runId: string,
  ): Promise<void>;
}

/** A field changed, or nothing if it did not. Keeps every diff one-liner. */
export function changed(
  field: string,
  from: string | number | null | undefined,
  to: string | number | null | undefined,
): ImportChange[] {
  const before = from === null || from === undefined ? "" : String(from);
  const after = to === null || to === undefined ? "" : String(to);

  return before === after ? [] : [{ field, from: before, to: after }];
}

/** AED for a preview message, from fils. */
export function aed(fils: number): string {
  return `AED ${(fils / 100).toFixed(2)}`;
}
