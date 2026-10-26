import { StatusPill } from "@/components/domain/orders/status-pill";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DateText } from "@/components/ui/date-text";
import { Money } from "@/components/ui/money";
import { listRecentOrders } from "@/lib/data";
import type { OrderListItem } from "@/lib/data";

/** The five newest orders, as the spec's "Recent orders" block. */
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
    header: "Placed",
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

export async function RecentOrders() {
  const orders = await listRecentOrders();

  return (
    <Card
      title="Recent orders"
      action={
        <ButtonLink href="/orders" variant="ghost" size="sm">
          View all →
        </ButtonLink>
      }
    >
      <DataTable
        caption="The five most recent orders"
        columns={COLUMNS}
        rows={orders}
        getRowKey={(order) => order.reference}
        rowHref={(order) => `/orders?order=${order.reference}`}
        empty={{
          title: "No orders yet.",
          hint: "Orders placed in the customer app appear here.",
        }}
      />
    </Card>
  );
}
