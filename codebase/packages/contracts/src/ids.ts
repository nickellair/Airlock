import { z } from "zod";

/**
 * The reference numbers Acme uses. All of them are searchable in the admin panel.
 *
 * There is deliberately no picklist schema here: decision D6 of 9 Sep 2026
 * removed picklists from the product. Invoice numbers were removed by the
 * same decision and brought back on 27 Nov 2026 as an Acme-internal reference
 * typed when delivering, never sent to the customer app. A shipment number
 * came with it and was removed again on 10 Dec 2026 with the Dispatched step.
 */

/** Created by the app when an order is placed, e.g. AC-841205. */
export const orderReferenceSchema = z
  .string()
  .regex(/^AC-\d{6}$/, "Order reference must look like AC-841205");
export type OrderReference = z.infer<typeof orderReferenceSchema>;

/**
 * Acme Gourmet's sales order number, exactly as Acme's ERP writes it, e.g.
 * AC-G-LSO/00012: the company (G for Gourmet), the series (ESO or LSO), a
 * slash and the number. Acme supplied this format on 10 Dec 2026. The number
 * has no fixed length: Acme's list shows both five and six digits.
 *
 * Checked where an SO number is typed or imported. Reads use
 * `storedSoNumberSchema` instead, so an order holding a number in the older
 * SO-55021 form keeps working everywhere it is shown.
 */
export const SO_NUMBER_PATTERN = /^AC-G-[EL]SO\/\d+$/;
export const soNumberSchema = z
  .string()
  .regex(SO_NUMBER_PATTERN, "SO number must look like AC-G-LSO/00012");
export type SoNumber = z.infer<typeof soNumberSchema>;

/** An SO number as stored: any non-empty text, whatever format it was typed in. */
export const storedSoNumberSchema = z.string().min(1);

/**
 * Acme's invoice number, typed when an order is delivered. Digits only, as Acme
 * asked. No prefix and no fixed length, because it comes out of Acme's ERP and
 * we were told only that it is numeric. Twenty digits is a ceiling, not a
 * format.
 */
export const invoiceNumberSchema = z
  .string()
  .regex(/^\d{1,20}$/, "Invoice number must be digits only");
export type InvoiceNumber = z.infer<typeof invoiceNumberSchema>;

/**
 * Client code, exactly as Acme's ERP writes it, e.g. GLC-1-0001. Unique, and how
 * imports match a client.
 *
 * Three letters, then the first character of the client's name (a letter or
 * a digit), then a four-digit number within that letter: GLC-1-0001 is
 * "SAMPLE HOSPITALITY", GLC-A-0001 is "SAMPLE HOTELS". Acme supplied this format on
 * 7 Dec 2026, and 2,127 of the 2,133 customers in their export follow it.
 *
 * Checked where a code is typed or imported, not where one is read: a client
 * created before this rule keeps working, and is asked for a valid code the
 * next time someone saves its details.
 */
export const CLIENT_CODE_PATTERN = /^[A-Z]{3}-[A-Z0-9]-\d{4}$/;
export const clientCodeSchema = z
  .string()
  .regex(CLIENT_CODE_PATTERN, "Client code must look like GLC-1-0001");
export type ClientCode = z.infer<typeof clientCodeSchema>;

/** Product code, e.g. PC-BRB. Unique, and how imports match a product. */
export const productCodeSchema = z
  .string()
  .min(2, "Product code is required")
  .regex(/^[A-Z0-9][A-Z0-9-]*$/, "Product code must look like PC-BRB");
export type ProductCode = z.infer<typeof productCodeSchema>;
