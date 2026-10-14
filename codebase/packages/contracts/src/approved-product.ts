import { z } from "zod";
import { filsSchema } from "./money.js";

/**
 * One line of a client's approved range: a product they may order, at the price
 * Acme agreed with them.
 *
 * The price is fixed. Clients never change it and the assistant never
 * negotiates it; only Acme staff change it, in the admin panel. Prices are
 * frozen onto an order when it is placed, so changing one here never alters
 * a past order.
 */
export const approvedProductSchema = z.object({
  clientId: z.string().min(1),
  productId: z.string().min(1),
  /** May differ from the product's base price. That is the point. */
  clientPriceFils: filsSchema,
  /** Overrides the product's own MOQ when set. In units. */
  moq: z.number().int().positive().optional(),
});
export type ApprovedProduct = z.infer<typeof approvedProductSchema>;
