import { z } from "zod";
import { filsSchema } from "./money.js";

/**
 * What Acme changed on an order, and what it was before.
 *
 * An order is a record of what was agreed, so changing one is not an edit in
 * the ordinary sense: it is an event with a before and an after, and the
 * before has to survive. That is why this shape carries both sides of every
 * number rather than just the new value.
 *
 * A revision can only ever *reduce*. There is no addition, no substitution and
 * no price change, so the customer's total can only fall. That is the whole
 * reason this can be told to a customer as information rather than negotiated
 * with them as a new offer.
 *
 * Stored as JSON on the history event that records it, the same way
 * ImportRun.preview keeps the rows staff confirmed. What Acme saw when they
 * pressed the button is what is kept, not a recomputation that could later
 * disagree with it.
 */

/** One line Acme reduced or withdrew. */
export const orderRevisionLineSchema = z.object({
  /**
   * The frozen copy, repeated here on purpose.
   *
   * The line itself still holds these, but a revision has to read correctly on
   * its own years later, and the customer is shown this record rather than the
   * line. Copying three short strings is cheaper than a join that has to stay
   * truthful.
   */
  code: z.string().min(1),
  name: z.string().min(1),
  unit: z.string().min(1),
  change: z.enum(["reduced", "withdrawn"]),
  quantityBefore: z.number().int().positive(),
  /** Zero when the line was withdrawn outright. */
  quantityAfter: z.number().int().nonnegative(),
});
export type OrderRevisionLine = z.infer<typeof orderRevisionLineSchema>;

export const orderRevisionSchema = z.object({
  /** Only the lines that changed. An untouched line is not listed. */
  lines: z.array(orderRevisionLineSchema).min(1),
  /**
   * The order's money either side of the revision.
   *
   * VAT is not carried: it is derived from the subtotal by orderTotals() and
   * storing it would be a fourth number that can disagree with the other
   * three. The two totals are what the customer is shown.
   */
  subtotalFilsBefore: filsSchema,
  totalFilsBefore: filsSchema,
  subtotalFilsAfter: filsSchema,
  totalFilsAfter: filsSchema,
});
export type OrderRevision = z.infer<typeof orderRevisionSchema>;

/**
 * What staff send to revise an order, alongside the acknowledgement.
 *
 * Keyed by `position`, which is unique per order and already the render order.
 * Not by productId: a line whose product was hard-deleted carries a null one,
 * and not by array index, which stops meaning anything the moment a line is
 * removed.
 *
 * A quantity of zero withdraws the line. That is not the same as reducing to
 * zero, which the database refuses outright: OrderLine_quantity_positive.
 */
export const reviseOrderLineSchema = z.object({
  position: z.number().int().nonnegative(),
  quantity: z.number().int().nonnegative(),
});

export const reviseOrderSchema = z.object({
  lines: z.array(reviseOrderLineSchema).min(1),
});
export type ReviseOrderInput = z.infer<typeof reviseOrderSchema>;
