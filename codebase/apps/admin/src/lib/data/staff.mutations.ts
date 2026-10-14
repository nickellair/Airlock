import type { Permission, Role } from "@app/contracts";
import { db } from "./mock/db";

/** Writes against the mock staff list. See mock/db.ts on persistence. */

export type StaffResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not-found" | "email-taken" | "cannot-deactivate-self" };

export async function updateStaff(
  staffId: string,
  input: {
    name: string;
    email: string;
    role: Role;
    permissions: Permission[];
  },
): Promise<StaffResult> {
  const member = db.staff.find((candidate) => candidate.id === staffId);
  if (!member) return { ok: false, reason: "not-found" };

  const emailTaken = db.staff.some(
    (candidate) =>
      candidate.id !== staffId &&
      candidate.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (emailTaken) return { ok: false, reason: "email-taken" };

  member.name = input.name;
  member.email = input.email;
  member.role = input.role;
  member.permissions = input.permissions;

  return { ok: true, id: member.id };
}

/**
 * Activate or deactivate a staff member.
 *
 * The spec is explicit that nobody may deactivate themselves, so the rule is
 * enforced here as well as hidden in the UI — a stale page must not be able to
 * lock the last administrator out.
 */
export async function setStaffStatus(
  staffId: string,
  status: "active" | "inactive",
  actingStaffId: string,
): Promise<StaffResult> {
  if (status === "inactive" && staffId === actingStaffId) {
    return { ok: false, reason: "cannot-deactivate-self" };
  }

  const member = db.staff.find((candidate) => candidate.id === staffId);
  if (!member) return { ok: false, reason: "not-found" };

  member.status = status;
  return { ok: true, id: member.id };
}

export async function addStaff(input: {
  name: string;
  email: string;
  role: Role;
}): Promise<StaffResult> {
  const emailTaken = db.staff.some(
    (candidate) => candidate.email.toLowerCase() === input.email.toLowerCase(),
  );
  if (emailTaken) return { ok: false, reason: "email-taken" };

  // Ids are sequential on the highest existing number, not the array length:
  // length collides after a removal, which is a bug the prototype had.
  const highest = db.staff.reduce((max, member) => {
    const digits = Number.parseInt(member.id.replace(/\D/g, ""), 10);
    return Number.isFinite(digits) ? Math.max(max, digits) : max;
  }, 0);

  const id = `U-${String(highest + 1).padStart(3, "0")}`;

  db.staff.push({
    id,
    name: input.name,
    email: input.email,
    role: input.role,
    // A new account is invited, never given a password; the sign-in code is
    // the only way in until they choose to set one.
    permissions: DEFAULT_PERMISSIONS[input.role],
    status: "active",
    hasPassword: false,
  });

  return { ok: true, id };
}

/**
 * What each role can do before anyone touches the individual switches.
 * Derived from the spec's description of the three roles.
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
