import { z } from "zod";

/**
 * The command palette's results.
 *
 * Only the groups backed by data are here. "Pages" is a fourth group in the
 * admin's palette, but those are its own navigation items — the API has no
 * business knowing a client lives at /clients/:id, so each client prepends its
 * pages and turns a hit into a link itself.
 *
 * Searchable keys are client name, code and email; order reference and SO
 * number; product name and code. Not invoice number, which decision D6
 * removed from the product.
 */
export const searchGroupSchema = z.enum(["Clients", "Orders", "Products"]);
export type SearchGroup = z.infer<typeof searchGroupSchema>;

export const searchHitSchema = z.object({
  group: searchGroupSchema,
  /** The client id, order reference or product id the caller links to. */
  id: z.string().min(1),
  title: z.string(),
  subtitle: z.string(),
});
export type SearchHit = z.infer<typeof searchHitSchema>;

/** Lenient like the other query schemas: this is typed into a box. */
export const searchQuerySchema = z.object({
  q: z.string().trim().max(120).default("").catch(""),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

/** Per group, so one noisy group cannot crowd out the others. */
export const SEARCH_LIMIT_PER_GROUP = 5;

export const dashboardSummarySchema = z.object({
  ordersToday: z.number().int().nonnegative(),
  ordersThisWeek: z.number().int().nonnegative(),
  awaitingAcknowledgement: z.number().int().nonnegative(),
  activeClients: z.number().int().nonnegative(),
  totalProducts: z.number().int().nonnegative(),
});
export type DashboardSummary = z.infer<typeof dashboardSummarySchema>;
