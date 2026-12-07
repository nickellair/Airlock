import { z } from "zod";
import { addressSchema } from "./address.js";
import { filsSchema } from "./money.js";
import {
  clientCodeSchema,
  invoiceNumberSchema,
  orderReferenceSchema,
  shipmentNumberSchema,
  soNumberSchema,
} from "./ids.js";
import { orderRevisionSchema } from "./order-revision.js";

/**
 * Order lifecycle, in the wording the wiki uses (wiki/product/02-core-concepts).
 * These four names are used everywhere — admin panel, customer app, emails.
 *
 * Decision D7 proposed collapsing this to just Placed and Delivered and was
 * settled the other way: all four stay. Consumers should still read the flow
 * from order-status.ts rather than branching on these values directly.
 */
export const orderStatusSchema = z.enum([
  "placed",
  "acknowledged",
  "dispatched",
  "delivered",
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

/**
 * A line on a placed order. The product's name, packing and price are copied
 * here when the order is placed and never updated afterwards: editing a product
 * or a price must not rewrite history.
 *
 * Two fields are the exception, and only Acme can move them: `quantity` can be
 * reduced, and the line can be withdrawn altogether, while Acme is acknowledging
 * an order they cannot fill in full. Both are recorded as a revision on the
 * order's history (see order-revision.ts), and neither touches the frozen copy
 * above. A withdrawn line is simply absent from `lines`.
 */
export const orderLineSchema = z.object({
  productId: z.string().min(1),
  /**
   * Render order, and the handle a revision uses to name this line.
   *
   * Unique per order and stable across a revision, which is what makes it the
   * identifier rather than the array index: an index stops meaning anything as
   * soon as a line is withdrawn.
   *
   * Optional for the same reason as `code` below, so orders written before the
   * field existed still parse. Every live response carries it.
   */
  position: z.number().int().nonnegative().optional(),
  /** Frozen copy of the product name at the time of ordering. */
  name: z.string().min(1),
  /**
   * Frozen copy of the product code and photo.
   *
   * The wiki lists only name, packing, price and quantity as frozen, but the
   * order panel *displays* the code and the photo, and products can be
   * removed. Without these, deleting a product silently changes how a
   * long-delivered order looks — which is the thing "past orders keep their
   * copy of the product" exists to prevent.
   *
   * Optional for now so orders written before this field existed still parse.
   */
  code: z.string().optional(),
  imageUrl: z.string().optional(),
  brand: z.string().default(""),
  /** Frozen copy of the packing description. */
  packing: z.string().default(""),
  unit: z.string().min(1),
  quantity: z.number().int().positive(),
  /** Frozen price in fils (AED minor units) — integers only, never floats. */
  unitPriceFils: filsSchema,
});
export type OrderLine = z.infer<typeof orderLineSchema>;

/**
 * What kind of thing happened, as opposed to how it reads.
 *
 * `action` is prose and always has been, which is right for display and wrong
 * for anything that has to branch. The customer app's timeline used to find
 * the event for a step by comparing `action` to the status label with the case
 * folded, so any new wording silently rendered nowhere. Readers match on this
 * instead.
 *
 * Defaulted so the generated seed fixtures, written before the field existed,
 * still parse.
 */
export const orderEventKindSchema = z
  .enum([
    "placed",
    "status",
    // One per reference number, written when it is corrected rather than
    // typed as part of a step. The names are the REFERENCE_NUMBER_KEYS.
    "soNumber",
    "shipmentNumber",
    "invoiceNumber",
    "revised",
  ])
  .default("status");
export type OrderEventKind = z.infer<typeof orderEventKindSchema>;

/** One entry in an order's history: who changed what, and when. */
export const orderEventSchema = z.object({
  at: z.iso.datetime(),
  /** Display name of the staff member, e.g. "Sam". */
  by: z.string().min(1),
  /** What happened, e.g. "Acknowledged". */
  action: z.string().min(1),
  kind: orderEventKindSchema,
  /**
   * Present only on a `revised` event: what Acme changed, and what it was
   * before. Both the admin panel and the customer app render the order's
   * change from this, so neither has to reconstruct it from the lines.
   */
  revision: orderRevisionSchema.optional(),
});
export type OrderEvent = z.infer<typeof orderEventSchema>;

export const orderSchema = z.object({
  reference: orderReferenceSchema,
  status: orderStatusSchema,
  clientId: z.string().min(1),
  /**
   * GLC-1-0001, the client's own code.
   *
   * Optional because only the admin panel has a use for it. `/me/orders`
   * serves one client their own orders, so repeating their code on every one
   * tells them nothing they did not already know, and requiring it would mean
   * filling it in the customer repository and in every mobile fixture for a
   * field the customer app never renders. The same reasoning keeps `code`
   * optional on a line.
   */
  clientCode: clientCodeSchema.optional(),
  /** The one address this order is delivered to. */
  addressId: z.string().min(1),
  /** Frozen copy of that address as it was when the order was placed. */
  address: addressSchema,
  /**
   * The lines still standing. A line Acme withdrew in a revision is absent.
   *
   * `min(1)` is load-bearing rather than defensive: it is why Acme cannot
   * withdraw the last line. An order with nothing in it would not parse here,
   * and there is no cancelled status for it to become, so the server refuses
   * the revision instead.
   */
  lines: z.array(orderLineSchema).min(1),
  placedAt: z.iso.datetime(),
  /** Set by Acme when the order is acknowledged. The one number clients see. */
  soNumber: soNumberSchema.optional(),
  /**
   * Set by Acme when dispatching and delivering. Acme-internal: the customer API
   * never fills them in (27 Nov 2026 D4), so on the client's side of the
   * contract they are always absent.
   */
  shipmentNumber: shipmentNumberSchema.optional(),
  invoiceNumber: invoiceNumberSchema.optional(),
  history: z.array(orderEventSchema).default([]),
});
export type Order = z.infer<typeof orderSchema>;
