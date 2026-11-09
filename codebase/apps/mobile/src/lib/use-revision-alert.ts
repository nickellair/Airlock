import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import type { Order } from "@app/contracts";
import { readSeenRevisions } from "@/lib/auth/session";
import { useOrders } from "@/lib/data/queries";

/**
 * Show the client, once, that Acme changed one of their orders.
 *
 * Mounted with the tab tree rather than fired from the splash, and that is the
 * whole reason this is a hook instead of a branch in `app/index.tsx`. The
 * takeover's one action opens the order, which lives inside the tabs: pushing
 * the modal as the root of a fresh stack would leave that button navigating
 * into a tree that was never mounted. Here the tabs are already up and the
 * modal sits on top of them.
 *
 * Fires at most once per mount. An order changed while the client is using the
 * app is caught by the notice on the order itself, not by interrupting them
 * mid-task: a takeover that can appear while somebody is filling a cart is a
 * takeover that will appear at the worst possible moment.
 */
/**
 * Whether this launch has already shown the takeover.
 *
 * Module scope, not a ref, and that distinction was a bug. Opening the order
 * from the takeover replaces the modal with a route inside the tabs, which
 * re-creates this layout: a ref reset to false, the hook found the same unseen
 * revision, and pushed the takeover straight back over the order the client
 * had just asked to see. It read as the button not working.
 *
 * Reset only by relaunching the app, which is exactly the scope wanted: once
 * per launch, whatever navigation does underneath.
 */
let alertedThisLaunch = false;

export function useRevisionAlert(): void {
  const { data: orders } = useOrders();

  /**
   * The seen list as a query so this hook has one readiness signal rather than
   * two, and so the cache is shared with anything else that needs it. It is
   * read once per launch; nothing invalidates it, because the only writer is
   * the takeover itself and it navigates away immediately after.
   */
  const { data: seen } = useQuery({
    queryKey: ["seen-revisions"],
    queryFn: () => readSeenRevisions(),
    staleTime: Infinity,
  });

  useEffect(() => {
    if (alertedThisLaunch || !orders || !seen) return;

    const unseen = firstUnseenRevision(orders, seen);
    if (!unseen) return;

    alertedThisLaunch = true;
    router.push(`/revision-notice?reference=${unseen}`);
  }, [orders, seen]);
}

/** The reference of the oldest order carrying a change not yet shown here. */
function firstUnseenRevision(
  orders: readonly Order[],
  seen: ReadonlySet<string>,
): string | undefined {
  for (const order of orders) {
    const revised = order.history.find((event) => event.kind === "revised");
    if (!revised) continue;

    // Keyed by the event's own timestamp, so revising an order twice is two
    // separate things to be told about rather than one.
    if (seen.has(`${order.reference}:${revised.at}`)) continue;

    return order.reference;
  }

  return undefined;
}
