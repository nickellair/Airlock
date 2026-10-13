import { z } from "zod";

/**
 * Order lifecycle, in the wording the wiki uses (wiki/product/02-core-concepts).
 * The admin console and the customer app must agree on these labels.
 */
export const orderStatusSchema = z.enum([
  "placed",
  "acknowledged",
  "dispatched",
  "delivered",
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

/** Every order gets a unique reference, e.g. AC-841205. */
export const orderReferenceSchema = z
  .string()
  .regex(/^AC-\d{6}$/, "Order reference must look like AC-841205");
export type OrderReference = z.infer<typeof orderReferenceSchema>;

export const orderLineSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive(),
  /** Price in fils (AED minor units) — integers only, never floats. */
  unitPriceFils: z.number().int().nonnegative(),
});
export type OrderLine = z.infer<typeof orderLineSchema>;

export const orderSchema = z.object({
  reference: orderReferenceSchema,
  status: orderStatusSchema,
  clientId: z.string().min(1),
  lines: z.array(orderLineSchema).min(1),
  placedAt: z.string().datetime(),
});
export type Order = z.infer<typeof orderSchema>;
