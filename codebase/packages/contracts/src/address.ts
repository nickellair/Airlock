import { z } from "zod";

/**
 * A delivery address, called a "branch" in conversation. A client has one or
 * more; an order is tied to exactly one.
 *
 * Clients cannot edit these — Acme does, and per decision D3 only an
 * Administrator may add, edit or remove one.
 */
export const addressSchema = z.object({
  id: z.string().min(1),
  /** What staff and clients call it, e.g. "Karama". */
  label: z.string().min(1, "Label is required"),
  line: z.string().min(1, "Address line is required"),
  area: z.string().default(""),
  siteContact: z.string().default(""),
  phone: z.string().default(""),
});
export type Address = z.infer<typeof addressSchema>;
