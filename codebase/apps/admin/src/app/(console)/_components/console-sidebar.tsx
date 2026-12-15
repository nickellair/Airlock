import { Sidebar } from "@/components/console/sidebar";
import { can, canSeeCatalogue, requireSession } from "@/lib/auth/session";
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
 *
 * The session is awaited on its own, before the counts. With an expired
 * cookie every count rejects with a 401 while `requireSession` redirects to
 * `/signed-out`, and inside one `Promise.all` whichever landed first would
 * win: sometimes the redirect, sometimes the error page. The redirect is the
 * only path that deletes the stale cookie, so it has to win every time.
 */
export async function ConsoleSidebar() {
  const session = await requireSession();

  // Not asked for by someone the catalogue is not offered to: the API would
  // refuse the count, and the refusal would take the whole sidebar with it.
  const showProducts = canSeeCatalogue(session);
  // The same for clients. Asking anyway is what put every console page on the
  // error screen for a default Operations account (15 Dec 2026).
  const showClients = can(session, "manageClients");

  const [awaiting, clients, products] = await Promise.all([
    countAwaitingAcknowledgement(),
    showClients ? countActiveClients() : 0,
    showProducts ? countActiveProducts() : 0,
  ]);

  return (
    <Sidebar
      counts={{ awaiting, clients, products }}
      showClients={showClients}
      showProducts={showProducts}
      showUsers={can(session, "manageUsers")}
    />
  );
}
