import { z } from "zod";
import { filsSchema } from "./money.js";
import { productCodeSchema } from "./ids.js";

/**
 * Products are grouped Division -> Category -> Product, and that order is the
 * order clients see in the app.
 *
 * The division list is a product decision still in flux (decision D1 proposes
 * dropping Acme Pantry), so consumers should read the list from their own config
 * rather than hardcoding these three strings.
 */
export const divisionSchema = z.enum(["Acme Frozen", "Acme Gourmet", "Acme Pantry"]);
export type Division = z.infer<typeof divisionSchema>;

/** What a client orders in: a carton, a bag, a piece. */
export const unitSchema = z.string().min(1);

/** Optional merchandising label. */
export const productTagSchema = z.enum([
  "Best seller",
  "Premium",
  "Chef's pick",
]);
export type ProductTag = z.infer<typeof productTagSchema>;

export const productStatusSchema = z.enum(["active", "inactive"]);
export type ProductStatus = z.infer<typeof productStatusSchema>;

export const productSchema = z.object({
  id: z.string().min(1),
  code: productCodeSchema,
  name: z.string().min(1, "Name is required"),
  /**
   * The brand, e.g. "Pantry". Required by the customer app's search, which
   * matches "name, code or brand" — the wiki's product field table omits it,
   * which is a gap rather than an intention. Decision D1 also assumes Pantry
   * survives as a brand once it stops being a division.
   */
  brand: z.string().default(""),
  division: divisionSchema,
  category: z.string().min(1),
  /** How it is packed, e.g. "10 x 1kg / carton". Display only. */
  packing: z.string().default(""),
  unit: unitSchema,
  /** The default price, before any per-client price overrides it. */
  basePriceFils: filsSchema,
  /** Square, per the look-and-feel rules. Absent means use the category image. */
  imageUrl: z.string().optional(),
  tag: productTagSchema.optional(),
  /** Minimum order quantity, in units. A client override wins over this. */
  moq: z.number().int().positive().optional(),
  status: productStatusSchema.default("active"),
});
export type Product = z.infer<typeof productSchema>;
