import { z } from "zod";
import { orderStatusSchema } from "./order.js";

/**
 * The filters every list endpoint and every list screen accepts.
 *
 * Shared because the admin builds these as URL search params and the API parses
 * them back, so a disagreement about a name or a default shows up as a filter
 * that silently does nothing. The parity test between the API repositories and
 * the admin's mock is only meaningful if both start from the same query.
 *
 * Every field is lenient: a malformed value falls back rather than failing the
 * request. That is deliberate. These arrive in a URL that a person can edit or
 * a stale bookmark can carry, and dropping one bad filter is a better answer
 * than refusing to show the page at all. Request *bodies* are strict — see the
 * write schemas, where a bad value means a bad record.
 */
const page = z.coerce.number().int().positive().catch(1);

const recordStatus = z.enum(["active", "inactive"]).optional().catch(undefined);

export const listQuerySchema = z.object({
  q: z.string().trim().max(120).optional().catch(undefined),
  page,
});
export type ListQuery = z.infer<typeof listQuerySchema>;

export const orderQuerySchema = listQuerySchema.extend({
  status: orderStatusSchema.optional().catch(undefined),
  /** A client id, to show one account's order history. */
  client: z.string().trim().optional().catch(undefined),
});
export type OrderQuery = z.infer<typeof orderQuerySchema>;

export const clientQuerySchema = listQuerySchema.extend({
  status: recordStatus,
});
export type ClientQuery = z.infer<typeof clientQuerySchema>;

/**
 * `division` is a trimmed string, not an enum of the three current divisions.
 * The schema stores it as text for the same reason: decision D1 may remove Acme
 * Pantry, and an unknown division should return nothing rather than become a
 * deploy. The admin's division tabs are built from its own decisions module.
 */
export const productQuerySchema = listQuerySchema.extend({
  division: z.string().trim().optional().catch(undefined),
  category: z.string().trim().optional().catch(undefined),
  status: recordStatus,
  /**
   * Leave out everything this client already has approved.
   *
   * The picker that adds products to a range asks for it. Filtering in SQL
   * rather than in the admin, because a client's range runs to hundreds and
   * the page of products to filter against would be several round trips.
   */
  notApprovedFor: z.string().trim().optional().catch(undefined),
});
export type ProductQuery = z.infer<typeof productQuerySchema>;

/** A client's approved range is filtered by text alone. */
export const approvedQuerySchema = listQuerySchema;
export type ApprovedQuery = z.infer<typeof approvedQuerySchema>;
