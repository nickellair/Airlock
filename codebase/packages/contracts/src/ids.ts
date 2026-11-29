import { z } from "zod";

/**
 * The reference numbers Acme uses. All of them are searchable in the admin panel.
 *
 * There is deliberately no picklist schema here: decision D6 of 9 Sep 2026
 * removed picklists from the product. Invoice numbers were removed by the
 * same decision and brought back on 27 Nov 2026, alongside a new shipment
 * number, as Acme-internal references typed when dispatching and delivering.
 * Neither is ever sent to the customer app.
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

/**
 * Shipment and invoice numbers are digits only, as Acme asked. No prefix and
 * no fixed length, because they come out of Acme's ERP and we were told only
 * that they are numeric. Twenty digits is a ceiling, not a format.
 */
const DIGITS_ONLY = /^\d{1,20}$/;

/** Acme's shipment number, typed when an order is dispatched. */
export const shipmentNumberSchema = z
  .string()
  .regex(DIGITS_ONLY, "Shipment number must be digits only");
export type ShipmentNumber = z.infer<typeof shipmentNumberSchema>;

/** Acme's invoice number, typed when an order is delivered. */
export const invoiceNumberSchema = z
  .string()
  .regex(DIGITS_ONLY, "Invoice number must be digits only");
export type InvoiceNumber = z.infer<typeof invoiceNumberSchema>;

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
