import { z } from "zod";
import { DIVISIONS } from "@/lib/config/decisions";
import { orderStatusSchema } from "@app/contracts";
import { PAGE_SIZE } from "./view-models";

/**
 * Parsers that turn URL search params into typed queries.
 *
 * Filters live in the URL rather than in component state, which is what lets
 * the tables stay server components: there is no client-side filtering to do.
 * It also makes a filtered view shareable and survives a refresh.
 *
 * Everything is lenient on purpose — a hand-edited URL should fall back to a
 * sensible default rather than crash the page.
 */

const page = z.coerce.number().int().positive().catch(1);

const base = z.object({
  q: z.string().trim().max(120).optional().catch(undefined),
  page,
});

export const orderQuerySchema = base.extend({
  status: orderStatusSchema.optional().catch(undefined),
  client: z.string().trim().optional().catch(undefined),
});
export type OrderQuery = z.infer<typeof orderQuerySchema>;

export const clientQuerySchema = base.extend({
  status: z.enum(["active", "inactive"]).optional().catch(undefined),
});
export type ClientQuery = z.infer<typeof clientQuerySchema>;

export const productQuerySchema = base.extend({
  division: z.enum(DIVISIONS).optional().catch(undefined),
  category: z.string().trim().optional().catch(undefined),
  status: z.enum(["active", "inactive"]).optional().catch(undefined),
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

export const approvedQuerySchema = base;
export type ApprovedQuery = z.infer<typeof approvedQuerySchema>;

/** Next 16 hands pages a promise of the params. */
export type SearchParams = Record<string, string | string[] | undefined>;

export function parseQuery<T extends z.ZodType>(
  schema: T,
  params: SearchParams,
): z.infer<T> {
  // Repeated params (?status=a&status=b) take the first value.
  const flat = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );
  return schema.parse(flat);
}

/** Slice a filtered list into the page a query asked for. */
export function paginate<T>(rows: T[], page: number, pageSize = PAGE_SIZE) {
  const start = (page - 1) * pageSize;
  return {
    rows: rows.slice(start, start + pageSize),
    total: rows.length,
    page,
    pageSize,
  };
}

/** Case-insensitive "does any of these fields contain the query" match. */
export function matches(query: string | undefined, ...fields: string[]) {
  if (!query) return true;
  const needle = query.toLowerCase();
  return fields.some((field) => field.toLowerCase().includes(needle));
}
