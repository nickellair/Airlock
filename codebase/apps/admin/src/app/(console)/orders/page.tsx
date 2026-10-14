import { Suspense } from "react";
import { SearchInput } from "@/components/ui/search-input";
import { Toolbar } from "@/components/ui/toolbar";
import { requireSession } from "@/lib/auth/session";
import { countOrdersByStatus, orderQuerySchema, parseQuery } from "@/lib/data";
import { TableSkeleton } from "../_components/section-skeleton";
import { OrderBook } from "./_components/order-book";
import { OrderFilters } from "./_components/order-filters";
import { OrderPanel } from "./_components/order-panel";

/**
 * The order book.
 *
 * Filters, search, page and the open panel are all search params. That keeps
 * the table and panel as server components with no client state to manage, and
 * makes any view shareable — including a link straight to one order, which the
 * dashboard and the command palette both rely on.
 *
 * `searchParams` is a promise in Next 16 and reading it is request-time work,
 * so the parts that depend on it sit inside Suspense boundaries while the page
 * heading and toolbar stay in the prerendered shell.
 */
export default function OrdersPage({ searchParams }: PageProps<"/orders">) {
  return (
    <div>
      <Toolbar>
        <SearchInput
          label="Search orders"
          placeholder="Reference, SO number or client…"
        />
        <Suspense fallback={<div className="h-10" />}>
          <Filters searchParams={searchParams} />
        </Suspense>
      </Toolbar>

      <Suspense fallback={<TableSkeleton title="" rows={8} />}>
        <Book searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={null}>
        <Panel searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Params = PageProps<"/orders">["searchParams"];

async function Filters({ searchParams }: { searchParams: Params }) {
  const query = parseQuery(orderQuerySchema, await searchParams);
  const counts = await countOrdersByStatus();

  return <OrderFilters active={query.status} counts={counts} />;
}

async function Book({ searchParams }: { searchParams: Params }) {
  const query = parseQuery(orderQuerySchema, await searchParams);

  return <OrderBook query={query} />;
}

/** Renders the slide-in panel only when ?order=… names one. */
async function Panel({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  const reference = params.order;

  if (typeof reference !== "string" || reference === "") return null;

  const query = parseQuery(orderQuerySchema, params);
  const session = await requireSession();

  return (
    <OrderPanel reference={reference} query={query} session={session} />
  );
}
