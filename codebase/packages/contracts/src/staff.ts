import { z } from "zod";

/**
 * Acme's own staff. Roles are fixed — there are no custom roles.
 */
export const roleSchema = z.enum(["Administrator", "Sales", "Operations"]);
export type Role = z.infer<typeof roleSchema>;

/**
 * Permission switches sit on top of the role, so a Sales user can be given or
 * denied something individually.
 */
export const permissionSchema = z.enum([
  "manageProducts",
  "manageClients",
  "managePricing",
  "viewOrders",
  "updateOrderStatus",
  "manageUsers",
]);
export type Permission = z.infer<typeof permissionSchema>;

export const PERMISSIONS = permissionSchema.options;

/** The label each switch shows in the admin panel. */
export const PERMISSION_LABELS: Record<Permission, string> = {
  manageProducts: "Manage Products",
  manageClients: "Manage Clients",
  managePricing: "Manage Pricing",
  viewOrders: "View Orders",
  updateOrderStatus: "Update Order Status",
  manageUsers: "Manage Users",
};

export const staffStatusSchema = z.enum(["active", "inactive"]);
export type StaffStatus = z.infer<typeof staffStatusSchema>;

export const staffSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid work email"),
  role: roleSchema,
  permissions: z.array(permissionSchema).default([]),
  status: staffStatusSchema.default("active"),
  /** A password is optional and admin-panel only; most staff sign in by code. */
  hasPassword: z.boolean().default(false),
  lastSignInAt: z.iso.datetime().optional(),
});
export type Staff = z.infer<typeof staffSchema>;
