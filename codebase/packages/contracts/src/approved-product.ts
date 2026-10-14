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
  /** Overrides the product's own MOQ when set. In units (decision D4). */
  moq: z.number().int().positive().optional(),
  /**
   * Per-client packing and unit overrides.
   *
   * Acme's own price sheets carry a UOM column (the packing, e.g. "1X20KG") and
   * a REMARKS column (the unit, e.g. KG / PC / BAG) per client, and the
   * approved-products import has a column for each. Usually they match the
   * product's own values; when they do not, the client's wins.
   */
  packing: z.string().optional(),
  unit: z.string().optional(),
});
export type ApprovedProduct = z.infer<typeof approvedProductSchema>;
