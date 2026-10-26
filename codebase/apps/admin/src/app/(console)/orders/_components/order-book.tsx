import { StatusPill } from "@/components/domain/orders/status-pill";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DateText } from "@/components/ui/date-text";
import { Money } from "@/components/ui/money";
import { Pagination } from "@/components/ui/pagination";
import { listOrders, type OrderListItem, type OrderQuery } from "@/lib/data";
import { ordersHref } from "./order-urls";

/**
 * The order book.
 *
 * No Picklist or Invoice columns: decision D6 removed both from the product.
 * The spec's §3 table still lists them, and the decision log is newer.
 */
const COLUMNS: Column<OrderListItem>[] = [
  {
    key: "reference",
    header: "Reference",
    cell: (order) => (
      <span className="font-semibold text-ink">{order.reference}</span>
    ),
  },
  { key: "client", header: "Client", cell: (order) => order.clientName },
  {
    key: "branch",
    header: "Address",
    cell: (order) => <span className="text-muted">{order.branchLabel}</span>,
  },
  {
    key: "placed",
    header: "Date",
    cell: (order) => (
      <span className="text-muted">
        <DateText iso={order.placedAt} />
      </span>
    ),
  },
  {
    key: "items",
    header: "Items",
    align: "right",
    cell: (order) => <span className="text-muted">{order.itemCount}</span>,
  },
  {
    key: "so",
    header: "SO",
    cell: (order) => (
      <span className="text-muted">{order.soNumber ?? "—"}</span>
    ),
  },
  {
    key: "total",
    header: "Est. total",
    align: "right",
    cell: (order) => (
      <Money fils={order.estimatedTotalFils} className="font-semibold" />
    ),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    cell: (order) => <StatusPill status={order.status} />,
  },
];

export async function OrderBook({ query }: { query: OrderQuery }) {
  const { rows, total, page, pageSize } = await listOrders(query);

  return (
    <Card>
      <DataTable
        caption="Orders, newest first"
        columns={COLUMNS}
        rows={rows}
        getRowKey={(order) => order.reference}
        rowHref={(order) => ordersHref(query, { order: order.reference })}
        empty={{
          title: "No orders match these filters.",
          hint: "Try clearing the status filter or searching a different reference.",
        }}
      />
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        hrefForPage={(next) => ordersHref(query, { page: next })}
      />
    </Card>
  );
}
