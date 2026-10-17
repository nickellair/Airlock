import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/token";

/**
 * Clears a dead session cookie, then sends you to sign in.
 *
 * This exists to break a loop that is otherwise unavoidable. The middleware
 * can only ask whether a cookie is *present*, so a token that has expired or
 * been revoked still looks like a session to it — and it bounces anybody
 * holding one away from /sign-in and into the panel. The panel then asks the
 * API, finds the session dead, and sends them back to /sign-in. Round and
 * round, with no way to sign in again.
 *
 * A Route Handler is the fix because it is the only place that can both
 * delete a cookie and redirect. `requireSession()` runs during render, where
 * cookies are read-only, so it redirects here instead of straight to
 * /sign-in.
 */
export async function GET(request: Request) {
  const store = await cookies();
  store.delete(SESSION_COOKIE);

  return NextResponse.redirect(new URL("/sign-in", request.url));
}
