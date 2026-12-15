import { Walkthrough } from "@/components/console/walkthrough";
import { can, requireSession } from "@/lib/auth/session";

/**
 * The walkthrough, told which stops the reader can actually visit.
 *
 * Its last stop lights up Users, which the sidebar only offers to someone
 * with the Manage Users switch. The tour is a client component and cannot
 * ask who is signed in, so this reads the session for it, inside the
 * layout's Suspense boundary like the sidebar's own read. The session is
 * memoised per request, so this costs no second round trip.
 */
export async function ConsoleWalkthrough() {
  const session = await requireSession();

  return (
    <Walkthrough
      showUsers={can(session, "manageUsers")}
      showClients={can(session, "manageClients")}
    />
  );
}
