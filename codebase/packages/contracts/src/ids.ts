import { z } from "zod";

/**
 * The reference numbers Acme uses. All of them are searchable in the admin panel.
 *
 * Note there is deliberately no picklist or invoice schema here: decision D6
 * removed those from the product entirely (wiki/decision-log).
 */

/** Created by the app when an order is placed, e.g. AC-841205. */
export const orderReferenceSchema = z
  .string()
  .regex(/^AC-\d{6}$/, "Order reference must look like AC-841205");
export type OrderReference = z.infer<typeof orderReferenceSchema>;

/** Sales order number, e.g. SO-55021. */
export const soNumberSchema = z
  .string()
  .regex(/^SO-\d{5}$/, "SO number must look like SO-55021");
export type SoNumber = z.infer<typeof soNumberSchema>;

/** Client code, e.g. C-CPK-001. Unique, and how imports match a client. */
export const clientCodeSchema = z
  .string()
  .regex(/^C-[A-Z0-9-]+$/, "Client code must look like C-CPK-001");
export type ClientCode = z.infer<typeof clientCodeSchema>;

/** Product code, e.g. PC-BRB. Unique, and how imports match a product. */
export const productCodeSchema = z
  .string()
  .min(2, "Product code is required")
  .regex(/^[A-Z0-9][A-Z0-9-]*$/, "Product code must look like PC-BRB");
export type ProductCode = z.infer<typeof productCodeSchema>;
