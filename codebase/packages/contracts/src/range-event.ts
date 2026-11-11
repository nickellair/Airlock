import { z } from "zod";

/**
 * The history of a client's approved range: every product added, priced,
 * removed, or taken out because it was archived.
 *
 * This is an event with a diff rather than a snapshot, unlike an address's
 * history. An address is a record people read whole; a price is one number
 * people want to compare with the one before it, and the question an auditor
 * asks is "what was it, and who changed it", not "show me the row".
 */
export const rangeChangeSchema = z.enum(["approved", "priced", "removed", "archived"]);
export type RangeChange = z.infer<typeof rangeChangeSchema>;

const fieldValue = z.union([z.string(), z.number(), z.null()]);

/**
 * One field, before and after. The same {field, from, to} shape every import
 * preview already lists its changes in, so a reader meets one diff vocabulary.
 *
 * `price` is in fils, like every amount in this product. A product entering
 * the range has `from: null`; one leaving it has `to: null`.
 */
export const rangeEventFieldSchema = z.object({
  field: z.enum(["price", "moq", "packing", "unit"]),
  from: fieldValue,
  to: fieldValue,
});
export type RangeEventField = z.infer<typeof rangeEventFieldSchema>;

export const rangeEventDetailSchema = z.array(rangeEventFieldSchema);

export const approvedProductEventSchema = z.object({
  id: z.string().min(1),
  at: z.iso.datetime(),
  change: rangeChangeSchema,
  /** Absent once the product no longer exists; the frozen code and name remain. */
  productId: z.string().optional(),
  productCode: z.string(),
  productName: z.string(),
  /** The staff member's name as it was, frozen. */
  by: z.string(),
  /** The device the change was made from, e.g. "Chrome on macOS". */
  device: z.string(),
  /** Present when the change arrived through an import. */
  importRunId: z.string().optional(),
  detail: rangeEventDetailSchema,
});
export type ApprovedProductEvent = z.infer<typeof approvedProductEventSchema>;
