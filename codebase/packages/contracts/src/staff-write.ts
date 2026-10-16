import { z } from "zod";
import { permissionSchema, roleSchema, staffStatusSchema } from "./staff.js";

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

/** Editing an existing account, where the switches are set individually. */
export const staffInputSchema = newStaffSchema.extend({
  permissions: z.array(permissionSchema),
});
export type StaffInput = z.infer<typeof staffInputSchema>;

export const staffStatusInputSchema = z.object({
  status: staffStatusSchema,
});
export type StaffStatusInput = z.infer<typeof staffStatusInputSchema>;
