import { z } from "zod";
import { PAGE_SIZE } from "./view-models";

/**
 * The filters the list screens read out of the URL.
 *
 * The schemas themselves live in @app/contracts, because the API parses the
 * same search params back off the wire — see list-query.ts there, which also
 * explains why they are lenient. This module is only the Next-shaped half:
 * turning `searchParams` into something a schema can parse.
 *
 * Filters live in the URL rather than in component state, which is what lets
 * the tables stay server components: there is no client-side filtering to do.
 * It also makes a filtered view shareable and survives a refresh.
 */
export {
  approvedQuerySchema,
  clientQuerySchema,
  orderQuerySchema,
  productQuerySchema,
  type ApprovedQuery,
  type ClientQuery,
  type OrderQuery,
  type ProductQuery,
} from "@app/contracts";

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
