import { NextResponse, type NextRequest } from "next/server";

/**
 * Turns away requests with no session before a page renders.
 *
 * Here rather than in each page, for a reason specific to this app: under
 * `cacheComponents`, reading a cookie during render opts the route out of
 * prerendering. Every console route currently prerenders its shell and
 * streams the rest, and a `cookies()` call in the layout would end that for
 * all of them at once. Middleware runs before the route, so the shell stays
 * prerenderable and the check still happens on every request.
 *
 * What this check is NOT is authentication. It only asks whether a cookie is
 * present; it cannot ask the API whether the session behind it is live
 * without turning every navigation into a round trip. The authoritative
 * check is `getSession()`, which reads `/auth/me` inside the Suspense
 * boundary that was already doing request-time work — and `requireSession()`
 * redirects here if the answer is no.
 *
 * So: middleware stops the signed-out, and the page stops the stale. Both
 * are needed, and neither is sufficient.
 */
const SESSION_COOKIE = "acme-session";

/** Reachable without a session. Everything else needs one. */
const PUBLIC_PATHS = ["/sign-in"];

/**
 * Let through whatever the cookie says.
 *
 * `/signed-out` clears a dead session cookie and is reached *because* the
 * cookie looks valid to this function and is not. Bouncing it away like any
 * other path would make the loop it exists to break unbreakable.
 */
const ALWAYS_ALLOWED = ["/signed-out"];

/**
 * The header the console shell reads to know which page it is drawing.
 *
 * A layout cannot see the current route on the server, and the top bar's
 * heading depends on it. Reading it from `usePathname()` made that heading
 * client-only, so the page had no `h1` at all until JavaScript ran. Middleware
 * already sees every request, so it can simply say.
 */
export const PATHNAME_HEADER = "x-pathname";

/** Continue, telling the server which path this is. */
function proceed(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PATHNAME_HEADER, request.nextUrl.pathname);

  return NextResponse.next({ request: { headers } });
}

function matches(pathname: string, paths: string[]): boolean {
  return paths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has(SESSION_COOKIE);

  if (matches(pathname, ALWAYS_ALLOWED)) return proceed(request);

  if (matches(pathname, PUBLIC_PATHS)) {
    // Already signed in: there is nothing on the sign-in screen for you.
    if (signedIn) return NextResponse.redirect(new URL("/", request.url));
    return proceed(request);
  }

  if (signedIn) return proceed(request);

  /**
   * Remember where they were going, so signing in lands them there rather
   * than on the dashboard. Only the path and query — an absolute URL here
   * would be an open redirect.
   */
  const signIn = new URL("/sign-in", request.url);
  if (pathname !== "/") signIn.searchParams.set("next", `${pathname}${search}`);

  return NextResponse.redirect(signIn);
}

export const config = {
  /**
   * Everything except Next's own assets and the favicon.
   *
   * `/downloads` is deliberately included: a spreadsheet of every client's
   * prices is exactly the thing that must not be fetchable without a
   * session.
   */
  matcher: ["/((?!_next/static|_next/image|favicon.ico|media/).*)"],
};
