import { Sidebar } from "@/components/console/sidebar";
import { requireSession } from "@/lib/auth/session";
import { signOutAction } from "../account/actions";
import { countActiveClients } from "@/lib/data/clients";
import { countAwaitingAcknowledgement } from "@/lib/data/orders";
import { countActiveProducts } from "@/lib/data/products";

/**
 * The sidebar's data, fetched inside the layout's Suspense boundary.
 *
 * It is a component rather than four awaits in the layout because under
 * `cacheComponents` any uncached read above a boundary stops the whole route
 * being prerendered — the shell would wait on the API before the first byte.
 * Keeping the reads down here lets the page frame render immediately and the
 * nav stream in behind it.
 */
export async function ConsoleSidebar() {
  const [session, awaiting, clients, products] = await Promise.all([
    requireSession(),
    countAwaitingAcknowledgement(),
    countActiveClients(),
    countActiveProducts(),
  ]);

  return (
    <Sidebar
      name={session.name}
      role={session.role}
      counts={{ awaiting, clients, products }}
      onSignOut={signOutAction}
    />
  );
}
