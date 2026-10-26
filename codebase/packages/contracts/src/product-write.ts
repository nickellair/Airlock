import { z } from "zod";
import { filsSchema } from "./money.js";
import { productCodeSchema } from "./ids.js";
import { divisionSchema, productStatusSchema, productTagSchema, unitSchema } from "./product.js";

/**
 * What staff send to create or change a catalogue product.
 *
 * Note `division` is required here while the list filter leaves it optional.
 * Saving a product needs somewhere to file it; filtering by a division nobody
 * uses is a stale URL that should simply find nothing.
 *
 * Neither end checks the division against a list any more. A division exists
 * because a product is in it, so the first product saved into "Acme Chilled"
 * creates it — which is the whole of the add-a-division feature.
 *
 * `status` is optional: the product form in the admin carries it alongside the
 * details and saves both at once, and splitting that into two requests would
 * make a single Save non-atomic. The dedicated status route stays for the
 * quick toggle, which sends nothing else.
 */
export const productInputSchema = z.object({
  code: productCodeSchema,
  name: z.string().trim().min(1, "Name is required"),
  brand: z.string().trim().default(""),
  division: divisionSchema,
  category: z.string().trim().min(1, "Category is required"),
  packing: z.string().trim().default(""),
  unit: unitSchema,
  basePriceFils: filsSchema,
  imageUrl: z.string().trim().url().optional(),
  tag: productTagSchema.optional(),
  moq: z.number().int().positive().optional(),
  status: productStatusSchema.optional(),
});
export type ProductInput = z.infer<typeof productInputSchema>;

/** Hiding a product from clients, which is a status change and never a delete. */
export const productStatusInputSchema = z.object({
  status: productStatusSchema,
});
export type ProductStatusInput = z.infer<typeof productStatusInputSchema>;
