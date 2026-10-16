import type { Permission, Staff } from "@app/contracts";
import { getActingStaff } from "@/lib/data/staff";

/**
 * Session and permissions.
 *
 * THERE IS STILL NO REAL AUTHENTICATION. The difference is where the pretence
 * lives: the API now answers "who am I" from `/staff/me`, backed by its own
 * development stand-in, so this app no longer has an opinion about it. When
 * the API starts reading a real session cookie, nothing here changes.
 */
export type Session = Staff;

export async function getSession(): Promise<Session | null> {
  return getActingStaff();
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
