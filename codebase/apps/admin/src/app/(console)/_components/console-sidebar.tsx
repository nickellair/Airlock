import { Sidebar } from "@/components/console/sidebar";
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
  const [awaiting, clients, products] = await Promise.all([
    countAwaitingAcknowledgement(),
    countActiveClients(),
    countActiveProducts(),
  ]);

  return <Sidebar counts={{ awaiting, clients, products }} />;
}
