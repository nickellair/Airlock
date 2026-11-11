import { StatusPill } from "@/components/domain/orders/status-pill";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DateText } from "@/components/ui/date-text";
import { Money } from "@/components/ui/money";
import { Pagination } from "@/components/ui/pagination";
import { listOrders, type OrderListItem, type OrderQuery } from "@/lib/data";
import { nameAddress } from "@/lib/domain/address";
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
    copyText: (order) => order.reference,
    cell: (order) => (
      <span className="font-semibold text-ink">{order.reference}</span>
    ),
  },
  {
    key: "client",
    header: "Client",
    // The code, not the name: a name is read, a code is pasted into the ERP.
    copyLabel: "client code",
    copyText: (order) => order.clientCode,
    // Name over code, rather than a code column of its own. This table already
    // carries eight columns, and a ninth buys nothing: the code is how staff
    // find the client in Acme's ERP, not something they scan the list by. The
    // products table sets the same name-over-code precedent.
    cell: (order) => (
      <>
        <span className="block leading-snug text-ink">{order.clientName}</span>
        <span className="block text-xs text-muted">{order.clientCode}</span>
      </>
    ),
  },
  {
    key: "branch",
    header: "Address",
    // Both, where Acme has both. The code sits under the label the same way a
    // client's does under their name, and on the rows where the label IS the
    // code, which is most of the ones that have one, nothing is repeated.
    cell: (order) => {
      const address = nameAddress({
        label: order.branchLabel,
        ...(order.addressCode ? { code: order.addressCode } : {}),
      });

      return (
        <>
          <span className="block leading-snug text-muted">
            {address.heading}
          </span>
          {address.code && (
            <span className="block text-xs text-muted">{address.code}</span>
          )}
        </>
      );
    },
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
    copyLabel: "SO number",
    // Empty until Acme acknowledges, and an empty string renders no control.
    // The cell shows a placeholder dash then, which is not worth copying.
    copyText: (order) => order.soNumber ?? "",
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
