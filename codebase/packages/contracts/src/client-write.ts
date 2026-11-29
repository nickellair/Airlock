import { z } from "zod";
import { filsSchema } from "./money.js";
import { clientCodeSchema } from "./ids.js";
import { clientStatusSchema } from "./client.js";

/**
 * What staff send to create or change a client, its branches, its prices and
 * its credit limit.
 *
 * Four different gates guard these in the API, which is why they are four
 * different shapes rather than one big client object: contact details are
 * `manageClients`, branches are Administrator-only under decision D3, prices
 * are `managePricing`, and the credit limit is Administrator-only under the
 * 27 Nov 2026 entry (D7).
 */
export const clientDetailsSchema = z.object({
  code: clientCodeSchema,
  name: z.string().trim().min(1, "Company name is required"),
  contactName: z.string().trim().default(""),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().default(""),
  paymentTerms: z.string().trim().default(""),
  accountManagerId: z.string().min(1).optional(),
});
export type ClientDetailsInput = z.infer<typeof clientDetailsSchema>;

/**
 * A branch. No `id`: it is identified by client and label, which is also how
 * the Delivery-addresses import matches one.
 */
export const addressInputSchema = z.object({
  label: z.string().trim().min(1, "Label is required"),
  /** Acme's ship-to code. Blank for most addresses: see addressSchema. */
  code: z.string().trim().optional(),
  line: z.string().trim().min(1, "Address line is required"),
  area: z.string().trim().default(""),
  siteContact: z.string().trim().default(""),
  phone: z.string().trim().default(""),
});
export type AddressInput = z.infer<typeof addressInputSchema>;

/** Onboarding: the details and at least one branch to deliver to. */
export const newClientSchema = clientDetailsSchema.extend({
  addresses: z.array(addressInputSchema).min(1, "Add at least one address"),
});
export type NewClientInput = z.infer<typeof newClientSchema>;

export const clientStatusInputSchema = z.object({
  status: clientStatusSchema,
});
export type ClientStatusInput = z.infer<typeof clientStatusInputSchema>;

/** The credit limit, or null to clear it. Administrator only. */
export const creditLimitInputSchema = z.object({
  creditLimitFils: filsSchema.nullable(),
});
export type CreditLimitInput = z.infer<typeof creditLimitInputSchema>;

/** The per-client price, fixed by Acme. A client never sees this route. */
export const approvedPriceSchema = z.object({
  clientPriceFils: filsSchema,
  moq: z.number().int().positive().optional(),
  packing: z.string().trim().optional(),
  unit: z.string().trim().optional(),
});
export type ApprovedPriceInput = z.infer<typeof approvedPriceSchema>;

/** Adding products to a range. Already-approved products are left alone. */
export const addApprovedSchema = z.object({
  items: z
    .array(approvedPriceSchema.extend({ productId: z.string().min(1) }))
    .min(1, "Choose at least one product"),
});
export type AddApprovedInput = z.infer<typeof addApprovedSchema>;
