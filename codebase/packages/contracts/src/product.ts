import { z } from "zod";
import { filsSchema } from "./money.js";
import { productCodeSchema } from "./ids.js";

/**
 * Products are grouped Division -> Category -> Product, and that order is the
 * order clients see in the app.
 *
 * Free text, like `category` beside it, and for the same reason: the division
 * list is a product decision still in flux — D1 proposes dropping Acme Pantry —
 * and Acme adds one without waiting for a deploy. It was an enum of three until
 * 26 Oct 2026; nothing but this schema ever enforced that, because the column
 * is text and the list filter already took any string.
 *
 * The divisions that exist are the distinct values on products, served by
 * `GET /products/divisions`. A spelling that differs only in case or spacing
 * from an existing one is snapped to it on write — see normaliseDivision in
 * the API — so "acme gourmet" joins Acme Gourmet instead of founding a rival.
 */
export const divisionSchema = z
  .string()
  .trim()
  .min(1, "Division is required")
  .max(40, "That is longer than 40 characters");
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
