import { notFound } from "next/navigation";
import { StatusPill } from "@/components/domain/orders/status-pill";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DateText } from "@/components/ui/date-text";
import { Money } from "@/components/ui/money";
import {
  getClient,
  listOrdersForClient,
  type OrderListItem,
} from "@/lib/data";

/** Tab 4: this client's orders, opening the same panel as the order book. */
const COLUMNS: Column<OrderListItem>[] = [
  {
    key: "reference",
    header: "Reference",
    cell: (order) => (
      <span className="font-semibold text-ink">{order.reference}</span>
    ),
  },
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
    key: "total",
    header: "Est. total",
    align: "right",
    cell: (order) => <Money fils={order.estimatedTotalFils} />,
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    cell: (order) => <StatusPill status={order.status} />,
  },
];

export default async function ClientOrdersPage({
  params,
}: PageProps<"/clients/[clientId]/orders">) {
  const { clientId } = await params;
  const client = await getClient(clientId);
  if (!client) notFound();

  const { rows } = await listOrdersForClient(clientId, { page: 1 });

  return (
    <div className="-m-5">
      <DataTable
        caption={`Orders placed by ${client.name}`}
        columns={COLUMNS}
        rows={rows}
        getRowKey={(order) => order.reference}
        rowHref={(order) => `/orders?order=${order.reference}`}
        empty={{
          title: "No orders yet.",
          hint: "Orders this client places in the app appear here.",
        }}
      />
    </div>
  );
}
