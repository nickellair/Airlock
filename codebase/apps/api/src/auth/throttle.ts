/**
 * Rate limits for the three endpoints that take no session.
 *
 * `POST /auth/code`, `POST /auth/code/verify` and `POST /auth/password` are
 * the entire unauthenticated surface of this API. Everything else is behind
 * SessionGuard, StaffGuard or ClientGuard. Until ingress was flipped none of
 * it was reachable from outside the container environment and none of this
 * was needed; a public address is what makes it needed.
 *
 * THESE ARE PER IP, AND ONE OF THOSE IPs IS THE ADMIN PANEL.
 * `apps/admin/src/lib/auth/sign-in.ts` is `server-only` and posts to these
 * routes from the admin container, so every staff sign-in in the company
 * arrives from a single address and shares a single budget. That is why the
 * numbers below are tens per ten minutes rather than the single digits an
 * endpoint like this would otherwise be given. It is also why the guard is
 * applied per route and never as an APP_GUARD: a global per-IP limit would
 * meter every server-side read the admin makes, through the one address it
 * makes them from, and the admin would start failing under its own traffic.
 *
 * None of this replaces the per-account rules in auth.service.ts, which are
 * tighter and unchanged: a 30 second resend window per address, a five
 * attempt cap per code row, and a ten minute code expiry. Those bound what
 * can be done to one account. These bound what one caller can do to many,
 * which is the part a public address newly exposes: asking for codes at
 * address after address, each one sending mail and writing a SignInEvent row.
 */

const minutes = (count: number): number => count * 60 * 1000;

/**
 * Asking for a code.
 *
 * The abuse this stops is enumeration and mail bombing. Twenty in ten minutes
 * is far above a real office and far below anything useful to a script.
 */
export const REQUEST_CODE_THROTTLE = { limit: 20, ttl: minutes(10) };

/**
 * Spending a code.
 *
 * Looser than requesting one because people mistype, and because the real
 * brake on guessing is the five attempt cap on the code row itself. This
 * bounds how quickly someone can work through freshly issued codes.
 */
export const VERIFY_CODE_THROTTLE = { limit: 30, ttl: minutes(10) };

/**
 * The staff password branch.
 *
 * The tightest of the three, and the only one where a single request can hand
 * over an account outright. There is no per-account lockout behind it, so
 * this limit is the whole defence against working through a password list.
 */
export const PASSWORD_THROTTLE = { limit: 10, ttl: minutes(10) };
