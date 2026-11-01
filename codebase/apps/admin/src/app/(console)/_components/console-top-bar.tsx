import { TopBar } from "@/components/console/top-bar";
import { requireSession } from "@/lib/auth/session";
import { signOutAction } from "../account/actions";

/**
 * The top bar's session, fetched inside the layout's Suspense boundary.
 *
 * Same reasoning as ConsoleSidebar: under `cacheComponents` an uncached read
 * above a boundary stops the whole route prerendering, so the session is read
 * down here and the header frame renders immediately.
 *
 * The heading is not resolved here. It depends on the current path, and a
 * layout does not re-render on navigation, so a title chosen here would be
 * stale from the second page onwards. See the note in `top-bar.tsx`.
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
