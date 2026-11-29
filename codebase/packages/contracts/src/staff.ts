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

/**
 * What a role is for, in one line, shown wherever a role is chosen or read.
 *
 * Acme asked (decision log, 27 Nov 2026 D8) because Sales and Operations looked
 * the same in the admin panel. Each line describes the role's starting
 * switches below, not what a particular person can do after an Administrator
 * changes theirs: changing the role never resets the switches.
 */
export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  Administrator:
    "Everything, including staff accounts, delivery addresses and client credit limits.",
  Sales:
    "Looks after clients: their details, their approved products and the prices they pay. Can also work orders.",
  Operations:
    "Works orders from Placed to Delivered. Nothing else unless a switch is turned on.",
};

/**
 * What each role can do before anyone touches the individual switches.
 *
 * Shared because both the admin panel and the API create staff accounts and
 * must agree on the starting point.
 */
export const DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  Administrator: [
    "manageProducts",
    "manageClients",
    "managePricing",
    "viewOrders",
    "updateOrderStatus",
    "manageUsers",
  ],
  Sales: ["manageClients", "managePricing", "viewOrders", "updateOrderStatus"],
  Operations: ["viewOrders", "updateOrderStatus"],
};

/**
 * Who may set, change or clear a client's credit limit: the role, not a
 * switch, because Acme said "Administrator only" (decision log, 27 Nov 2026
 * D7). Shared so the admin deciding whether to offer the form and the API
 * deciding whether to accept it read the same rule, as MAY_MANAGE_PASSWORDS
 * in auth.ts does.
 */
export const MAY_SET_CREDIT_LIMITS: ReadonlySet<Role> = new Set<Role>(["Administrator"]);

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
  /**
   * When the invitation was last sent, so the Users panel can say so beside
   * "Resend invitation" rather than offering a button with no feedback.
   */
  invitedAt: z.iso.datetime().optional(),
});
export type Staff = z.infer<typeof staffSchema>;
