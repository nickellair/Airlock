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
  /**
   * Acme's own ship-to code, e.g. "GC10002-01".
   *
   * Optional because not every address has one: every row of Acme's ship-to
   * export does, but an address added by hand may not.
   * Where it is absent the label is the only name the address has, and the
   * UI must not leave a gap where a code would be.
   */
  code: z.string().optional(),
  line: z.string().min(1, "Address line is required"),
  area: z.string().default(""),
  siteContact: z.string().default(""),
  phone: z.string().default(""),
});
export type Address = z.infer<typeof addressSchema>;

export const addressChangeSchema = z.enum(["created", "updated", "removed"]);
export type AddressChange = z.infer<typeof addressChangeSchema>;

/**
 * One entry in an address's history.
 *
 * A snapshot, not a diff. Every order points at the exact version it was
 * delivered to, so each entry has to read on its own rather than by
 * subtracting it from the one before.
 *
 * `changedByName` is frozen at the time rather than joined, so deactivating a
 * staff member never empties the history they wrote.
 */
export const addressVersionSchema = z.object({
  version: z.number().int().positive(),
  change: addressChangeSchema,
  label: z.string(),
  code: z.string().optional(),
  line: z.string(),
  area: z.string().default(""),
  siteContact: z.string().default(""),
  phone: z.string().default(""),
  changedAt: z.iso.datetime(),
  changedByName: z.string(),
});
export type AddressVersion = z.infer<typeof addressVersionSchema>;
