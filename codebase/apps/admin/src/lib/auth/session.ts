import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { MAY_EDIT_ACME_CONTACT, MAY_SET_CREDIT_LIMITS, canReadCatalogue } from "@app/contracts";
import type { Permission, SessionUser, SignInRecord, Staff } from "@app/contracts";
import { ApiError, api } from "@/lib/api/client";
import { sessionToken } from "./token";

/**
 * Who is signed in.
 *
 * Answered by the API from the session token this app forwards, so this file
 * has no opinion about credentials — it reads `/auth/me` and hands back a
 * `Staff`. That was the shape the development stand-in returned too, which
 * is why nothing above this changed when authentication became real.
 *
 * Memoised for the request with React's `cache`. The sidebar, the top bar
 * and most pages each ask who is signed in, and each used to be its own
 * round trip to `/auth/me`, with the API bumping the session's last-seen
 * time on every one of them. Now the first caller in a render starts the
 * read and the rest share it. Nothing is kept between requests: `cache`
 * lives for one render, so a revoked session is still noticed on the next.
 */
export type Session = Staff;

export const getSession = cache(async (): Promise<Session | null> => {
  if (!(await sessionToken())) return null;

  try {
    const user = await api.get<SessionUser>("/auth/me");

    // A client's token reaching the admin panel is not a staff session. It
    // cannot happen through this app's own sign-in, but the cookie is only
    // a string and this is the place that decides what it means here.
    return user.kind === "staff" ? user.staff : null;
  } catch (error) {
    // 401 is an expired or revoked session: ordinary, and the answer is to
    // sign in again. Anything else is the API being broken and should not be
    // disguised as being signed out.
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
});

/**
 * For pages that cannot render without a signed-in staff member.
 *
 * Redirects to `/signed-out`, not to `/sign-in`, and that indirection is
 * load-bearing. The middleware only knows whether a cookie is present, so a
 * token that has expired still looks like a session to it and gets bounced
 * away from the sign-in screen — straight back here. `/signed-out` is a
 * Route Handler that deletes the cookie first, which is the thing neither
 * the middleware nor this function can do: render is read-only for cookies.
 */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/signed-out");

  return session;
}

/** The spec's "My sign-in history (last 20)". */
export function mySignIns(): Promise<SignInRecord[]> {
  return api.get<SignInRecord[]>("/auth/me/sign-ins");
}

/** Permission switches sit on top of the role. */
export function can(session: Session, permission: Permission): boolean {
  return session.permissions.includes(permission);
}

/**
 * Whether the Products screen and the dashboard's catalogue card are offered.
 * The rule lives in contracts beside the API's own check, so the link and the
 * refusal cannot disagree.
 */
export function canSeeCatalogue(session: Session): boolean {
  return canReadCatalogue(session.permissions);
}

/**
 * Decision D3 (agreed): delivery addresses may only be added, edited or
 * removed by an Administrator, not by Sales (who can otherwise manage
 * clients) or Operations.
 */
export function canManageAddresses(session: Session): boolean {
  return session.role === "Administrator";
}

/**
 * Decision log, 27 Nov 2026 D7: a client's credit limit is set by an
 * Administrator only. The API refuses anyone else; this decides whether the
 * form is offered or the value shown read-only.
 */
export function canSetCreditLimits(session: Session): boolean {
  return MAY_SET_CREDIT_LIMITS.has(session.role);
}

/**
 * Decision log, 11 Dec 2026 D1: Acme's contact details, as the app shows them,
 * are changed by an Administrator only. Everyone else sees them read-only.
 */
export function canEditAcmeContact(session: Session): boolean {
  return MAY_EDIT_ACME_CONTACT.has(session.role);
}
