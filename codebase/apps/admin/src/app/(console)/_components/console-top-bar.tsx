import { headers } from "next/headers";
import { TopBar, titleFor } from "@/components/console/top-bar";
import { PATHNAME_HEADER } from "@/middleware";
import { requireSession } from "@/lib/auth/session";
import { signOutAction } from "../account/actions";

/**
 * The top bar's session and heading, inside the layout's Suspense boundary.
 *
 * Same reasoning as ConsoleSidebar: under `cacheComponents` an uncached read
 * above a boundary stops the whole route prerendering, so the session is read
 * down here and the page frame renders immediately.
 *
 * Reading `headers()` costs nothing extra. This component is already
 * request-time work because of `requireSession()`, and the alternative was
 * deriving the title from `usePathname()` in a client component, which left
 * the page with no `h1` until JavaScript ran.
 */
export async function ConsoleTopBar() {
  const [session, requestHeaders] = await Promise.all([
    requireSession(),
    headers(),
  ]);

  return (
    <TopBar
      title={titleFor(requestHeaders.get(PATHNAME_HEADER) ?? "/")}
      name={session.name}
      role={session.role}
      onSignOut={signOutAction}
    />
  );
}
