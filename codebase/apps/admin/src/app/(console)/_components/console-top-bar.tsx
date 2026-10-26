import { TopBar } from "@/components/console/top-bar";
import { requireSession } from "@/lib/auth/session";
import { signOutAction } from "../account/actions";

/**
 * The top bar's session, fetched inside the layout's Suspense boundary.
 *
 * Same reasoning as ConsoleSidebar: under `cacheComponents` an uncached read
 * above a boundary stops the whole route prerendering, so the session is read
 * down here and the header frame renders immediately.
 */
export async function ConsoleTopBar() {
  const session = await requireSession();

  return (
    <TopBar
      name={session.name}
      role={session.role}
      onSignOut={signOutAction}
    />
  );
}
