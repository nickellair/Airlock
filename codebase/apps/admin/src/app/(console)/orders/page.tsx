import { Suspense } from "react";
import { SearchInput } from "@/components/ui/search-input";
import { Toolbar } from "@/components/ui/toolbar";
import { can, requireSession } from "@/lib/auth/session";
import { countOrdersByStatus, orderQuerySchema, parseQuery } from "@/lib/data";
import { TransferBar, TransferPanel } from "@/components/domain/transfer";
import { TableSkeleton } from "../_components/section-skeleton";
import { CopyOrderDialog } from "./_components/copy-order-dialog";
import { NextStepDialog } from "./_components/next-step-dialog";
import { OrderBook } from "./_components/order-book";
import { OrderFilters } from "./_components/order-filters";
import { OrderPanel } from "./_components/order-panel";
import { ordersHref } from "./_components/order-urls";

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
          placeholder="Reference, SO, shipment or invoice number, or client…"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Suspense fallback={<div className="h-10" />}>
            <Filters searchParams={searchParams} />
          </Suspense>
          <Suspense fallback={<div className="h-10 w-44" />}>
            <Transfer searchParams={searchParams} />
          </Suspense>
        </div>
      </Toolbar>

      <Suspense fallback={<TableSkeleton title="" rows={8} />}>
        <Book searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={null}>
        <Panel searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={null}>
        <ImportWindow searchParams={searchParams} />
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
  const session = await requireSession();

  return <OrderBook query={query} canUpdate={can(session, "updateOrderStatus")} />;
}

/**
 * The order book imports reference numbers only — never items or prices.
 * Both exports the spec lists live behind the same button: one row per
 * order, and one row per item.
 */
async function Transfer({ searchParams }: { searchParams: Params }) {
  const query = parseQuery(orderQuerySchema, await searchParams);

  return <TransferBar kinds={["orders"]} returnHref={ordersHref(query)} />;
}

async function ImportWindow({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  const query = parseQuery(orderQuerySchema, params);

  return <TransferPanel param={params.import} returnHref={ordersHref(query)} />;
}

/**
 * Renders the slide-in panel only when ?order=… names one, or the next-step
 * dialog when ?step=… does. One or the other, never both stacked: the two
 * are different ways of looking at one order, and the book's links only ever
 * set one of them.
 */
async function Panel({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  const step = typeof params.step === "string" && params.step !== "" ? params.step : null;
  const reference =
    typeof params.order === "string" && params.order !== "" ? params.order : null;

  if (!step && !reference) return null;

  const query = parseQuery(orderQuerySchema, params);
  const session = await requireSession();

  if (step) {
    return <NextStepDialog reference={step} query={query} session={session} />;
  }

  // Copy for ERP replaces the drawer for the same order while ?copy=1 is set.
  if (params.copy === "1") {
    return <CopyOrderDialog reference={reference!} query={query} />;
  }

  return (
    <OrderPanel reference={reference!} query={query} session={session} />
  );
}
