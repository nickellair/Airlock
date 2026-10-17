import { z } from "zod";

/**
 * Exporting to a spreadsheet.
 *
 * The promise that shapes all of this: "the columns are the same as the
 * import template, so you can export → edit in Excel → import back." So an
 * export's columns are the matching importer's columns, in the same order,
 * and a round trip is a test rather than a hope. An export may carry *extra*
 * columns the import ignores — the order book exports a client name and a
 * total that no import would ever write back.
 */
export const exportKindSchema = z.enum([
  "products",
  "clients",
  "addresses",
  "approvedProducts",
  "orders",
  "orderItems",
  "users",
  /** Export-only: there is nothing to import into a history. */
  "signIns",
]);
export type ExportKind = z.infer<typeof exportKindSchema>;

export const exportFormatSchema = z.enum(["xlsx", "csv"]).default("xlsx").catch("xlsx");
export type ExportFormat = z.infer<typeof exportFormatSchema>;

/**
 * "This view" repeats the search and filters on screen; "Everything" ignores
 * them. The default is everything, because a link with no filters on it
 * meaning "whatever I last looked at" would be a surprise.
 */
export const exportScopeSchema = z.enum(["view", "all"]).default("all").catch("all");
export type ExportScope = z.infer<typeof exportScopeSchema>;

export const exportQuerySchema = z.object({
  format: exportFormatSchema,
  scope: exportScopeSchema,
});
export type ExportQuery = z.infer<typeof exportQuerySchema>;

/** `airlock-orders-2026-10-11.xlsx`, as the spec spells it. */
export function exportFileName(
  stem: string,
  format: ExportFormat,
  on: Date,
): string {
  const date = on.toISOString().slice(0, 10);
  return `airlock-${stem}-${date}.${format}`;
}
