import type { OrderQuery } from "@/lib/data";

/**
 * Builds order-book URLs.
 *
 * Every piece of screen state — the status filter, the search text, the page,
 * and which order's panel is open — is a search param, so links have to carry
 * the others forward. One helper keeps that from being spelled out at each
 * call site, and keeps "close the panel" honest: it is simply this URL without
 * the `order` param.
 */
export function ordersHref(
  query: OrderQuery,
  overrides: {
    page?: number;
    /** The order whose panel is open. */
    order?: string;
    /**
     * The order whose next-step dialog is open, from the book's Next step
     * column. Separate from `order` because it opens a dialog, not the
     * drawer, and closing it returns to the book rather than to a panel.
     */
    step?: string;
    /**
     * With `order`: the Copy order details dialog for that order is open instead
     * of its drawer. Closing it returns to the drawer.
     */
    copy?: boolean;
  } = {},
): string {
  const params = new URLSearchParams();

  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);

  const page = overrides.page ?? query.page;
  if (page > 1) params.set("page", String(page));

  if (overrides.order) params.set("order", overrides.order);
  if (overrides.order && overrides.copy) params.set("copy", "1");
  if (overrides.step) params.set("step", overrides.step);

  const search = params.toString();
  return search ? `/orders?${search}` : "/orders";
}
