import { z } from "zod";
import { addressSchema } from "./address.js";
import { filsSchema } from "./money.js";
import { orderReferenceSchema, soNumberSchema } from "./ids.js";

/**
 * Order lifecycle, in the wording the wiki uses (wiki/product/02-core-concepts).
 * These four names are used everywhere — admin panel, customer app, emails.
 *
 * Decision D7 proposes collapsing this to just Placed and Delivered, but it is
 * still unresolved, so all four remain. Consumers should read the flow from
 * their own config module rather than branching on these values directly.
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
 */
export const orderLineSchema = z.object({
  productId: z.string().min(1),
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

/** One entry in an order's history: who changed what, and when. */
export const orderEventSchema = z.object({
  at: z.iso.datetime(),
  /** Display name of the staff member, e.g. "Sam". */
  by: z.string().min(1),
  /** What happened, e.g. "Acknowledged". */
  action: z.string().min(1),
});
export type OrderEvent = z.infer<typeof orderEventSchema>;

export const orderSchema = z.object({
  reference: orderReferenceSchema,
  status: orderStatusSchema,
  clientId: z.string().min(1),
  /** The one address this order is delivered to. */
  addressId: z.string().min(1),
  /** Frozen copy of that address as it was when the order was placed. */
  address: addressSchema,
  lines: z.array(orderLineSchema).min(1),
  placedAt: z.iso.datetime(),
  /** Set by Acme when the order is acknowledged. */
  soNumber: soNumberSchema.optional(),
  history: z.array(orderEventSchema).default([]),
});
export type Order = z.infer<typeof orderSchema>;
