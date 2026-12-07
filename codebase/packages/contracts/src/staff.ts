import { z } from "zod";
import { divisionSchema } from "./product.js";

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
/**
 * Who may look at the catalogue: its list, division tabs, categories and the
 * dashboard's catalogue card. Manage Products edits it; Manage Pricing changes
 * base prices, which cannot be done without seeing it. Anyone with neither,
 * such as an Operations account on its defaults, is not offered the Products
 * screen at all. The API and the admin both read this, so the link and the
 * refusal cannot drift apart.
 */
export const CATALOGUE_READERS: readonly Permission[] = ["manageProducts", "managePricing"];

/** Whether these switches let someone look at the catalogue. */
export function canReadCatalogue(permissions: readonly Permission[]): boolean {
  return CATALOGUE_READERS.some((permission) => permissions.includes(permission));
}

export const MAY_SET_CREDIT_LIMITS: ReadonlySet<Role> = new Set<Role>(["Administrator"]);

/**
 * Who always works with every division, whatever their account says.
 *
 * Acme asked on 7 Dec 2026 for division access to be set per person, catalogue
 * only: a staff member denied a division cannot see, edit, import or approve
 * its products. Administrators are left out of that, so the people who set
 * division access can never be locked out of part of the catalogue
 * themselves. A role rule rather than a switch, as MAY_SET_CREDIT_LIMITS is.
 */
export const ALWAYS_EVERY_DIVISION: ReadonlySet<Role> = new Set<Role>(["Administrator"]);

/**
 * The divisions a staff member works with: null for all of them, which is
 * the default, or the named ones. All is a value of its own rather than a
 * list of every division, so a division Acme adds later is open to everyone
 * who has not been restricted, which is what Acme asked for.
 */
export const divisionAccessSchema = z.array(divisionSchema).nullable();
export type DivisionAccess = z.infer<typeof divisionAccessSchema>;

/** Whether this access lets someone work with products in `division`. */
export function canAccessDivision(
  access: readonly string[] | null,
  division: string,
): boolean {
  if (access === null) return true;
  // Product writes snap a division's spelling to the existing one ("acme
  // gourmet" files under Acme Gourmet), so the check must not be stricter.
  const wanted = division.trim().toLowerCase();
  return access.some((allowed) => allowed.trim().toLowerCase() === wanted);
}

export const staffStatusSchema = z.enum(["active", "inactive"]);
export type StaffStatus = z.infer<typeof staffStatusSchema>;

export const staffSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid work email"),
  role: roleSchema,
  permissions: z.array(permissionSchema).default([]),
  /** Null, the default, for every division. See divisionAccessSchema. */
  divisions: divisionAccessSchema.default(null),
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
