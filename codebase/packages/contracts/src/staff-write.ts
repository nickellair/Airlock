import { z } from "zod";
import {
  divisionAccessSchema,
  permissionSchema,
  roleSchema,
  staffStatusSchema,
} from "./staff.js";

/**
 * Creating and changing Acme's own staff accounts.
 *
 * Nobody signs themselves up: an account exists because an Administrator
 * created it here. A new account therefore carries no password and no
 * permissions of its own — it starts on the defaults for its role, and the
 * sign-in code is the only way in until the person chooses to set one.
 */
export const newStaffSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Enter a valid work email"),
  role: roleSchema,
});
export type NewStaffInput = z.infer<typeof newStaffSchema>;

/**
 * Editing an existing account, where the switches are set individually.
 *
 * `divisions` is null for every division. A named list must name at least
 * one: an account restricted to none would open a catalogue with nothing in
 * it and no way to tell why. Leaving it out keeps what is stored, so a caller
 * that predates division access cannot reset it by saving.
 */
export const staffInputSchema = newStaffSchema.extend({
  permissions: z.array(permissionSchema),
  divisions: divisionAccessSchema.refine((access) => access === null || access.length > 0, {
    message: "Choose at least one division, or turn on All divisions.",
  }).optional(),
});
export type StaffInput = z.infer<typeof staffInputSchema>;

export const staffStatusInputSchema = z.object({
  status: staffStatusSchema,
});
export type StaffStatusInput = z.infer<typeof staffStatusInputSchema>;
