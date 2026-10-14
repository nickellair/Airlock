import type { Permission, Staff } from "@app/contracts";
import { getStaff } from "@/lib/data/staff";

/**
 * Session and permissions.
 *
 * THERE IS NO REAL AUTHENTICATION YET. The sign-in screen is UI only, and this
 * returns a fixed Administrator so the console can be built and reviewed.
 *
 * It is a function rather than a constant so that adding real auth is a change
 * here and nowhere else: read the session cookie, verify it, return the staff
 * member or redirect. Every caller already awaits it.
 *
 * The spec's rules this will have to enforce: no sign-up, accounts created
 * only in Users by an Administrator, and sign-out after inactivity.
 */
const DEVELOPMENT_STAFF_ID = "U-001";

export type Session = Staff;

export async function getSession(): Promise<Session | null> {
  return getStaff(DEVELOPMENT_STAFF_ID);
}

/** For pages that cannot render without a signed-in staff member. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) {
    // Once auth is real this becomes redirect("/sign-in").
    throw new Error("No signed-in staff member");
  }
  return session;
}

/** Permission switches sit on top of the role. */
export function can(session: Session, permission: Permission): boolean {
  return session.permissions.includes(permission);
}

/**
 * Decision D3 (agreed): delivery addresses may only be added, edited or
 * removed by an Administrator — not by Sales or Operations, even though they
 * can otherwise manage clients.
 */
export function canManageAddresses(session: Session): boolean {
  return session.role === "Administrator";
}
