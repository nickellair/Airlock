import { z } from "zod";
import { addressSchema } from "./address.js";
import { clientCodeSchema } from "./ids.js";
import { filsSchema } from "./money.js";

/**
 * A client is a business, never an individual: a hotel, restaurant or caterer.
 *
 * Invite only — nobody can sign up. Acme creates every client, and one client can
 * never see another client's anything.
 */
export const clientStatusSchema = z.enum(["active", "inactive"]);
export type ClientStatus = z.infer<typeof clientStatusSchema>;

export const clientSchema = z.object({
  id: z.string().min(1),
  code: clientCodeSchema,
  /** The business name, e.g. "Copper Pot Kitchen". */
  name: z.string().min(1, "Company name is required"),
  contactName: z.string().default(""),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().default(""),
  /** Free text, e.g. "30 days from invoice". */
  paymentTerms: z.string().default(""),
  /**
   * The client's credit limit in fils, or null when Acme has not set one
   * (decision log, 27 Nov 2026 D7). Set by an Administrator only, shown to
   * the client in their app, and never enforced here: airlock holds no
   * balance to enforce it against. Defaulted so fixtures written before the
   * field existed still parse.
   */
  creditLimitFils: filsSchema.nullable().default(null),
  /** The Acme staff member who looks after this client. */
  accountManagerId: z.string().optional(),
  /** An inactive client cannot sign in. */
  status: clientStatusSchema.default("active"),
  addresses: z.array(addressSchema).default([]),
});
export type Client = z.infer<typeof clientSchema>;
