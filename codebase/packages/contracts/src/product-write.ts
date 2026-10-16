import { z } from "zod";
import { filsSchema } from "./money.js";
import { productCodeSchema } from "./ids.js";
import { divisionSchema, productStatusSchema, productTagSchema, unitSchema } from "./product.js";

/**
 * What staff send to create or change a catalogue product.
 *
 * Note `division` is the enum here while the list filter is a plain string.
 * That is deliberate rather than an oversight: filing a product under a
 * division that does not exist is a bug worth a 400, but *filtering* by an
 * unknown one is a stale URL that should simply find nothing. The database
 * column is text so decision D1 stays a data change.
 *
 * There is no `id` and no `status` default drift: creating a product makes it
 * active, and changing its status is its own route, because "hide this from
 * clients" and "correct this product's details" are different intentions with
 * different audit trails.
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
});
export type ProductInput = z.infer<typeof productInputSchema>;

/** Hiding a product from clients, which is a status change and never a delete. */
export const productStatusInputSchema = z.object({
  status: productStatusSchema,
});
export type ProductStatusInput = z.infer<typeof productStatusInputSchema>;
