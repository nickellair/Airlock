import { nextStep } from "@app/contracts";
import { StatusPill } from "@/components/domain/orders/status-pill";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DateText } from "@/components/ui/date-text";
import { Money } from "@/components/ui/money";
import { Pagination } from "@/components/ui/pagination";
import { listOrders, type OrderListItem, type OrderQuery } from "@/lib/data";
import { nameAddress } from "@/lib/domain/address";
import { OneClickStep } from "./one-click-step";
import { ordersHref } from "./order-urls";

const addressOf = (order: OrderListItem) =>
  nameAddress({
    label: order.branchLabel,
    ...(order.addressCode ? { code: order.addressCode } : {}),
  });

/**
 * The order book.
 *
 * No Picklist or Invoice column: picklists were removed on 9 Sep 2026 (D6)
 * and invoice numbers on 14 Dec 2026 (D1). The SO number is the one Acme number
 * an order carries.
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
    // The same two lines as the client beside it: the name a person reads,
    // and under it the code Acme's ERP knows the address by. An address
    // with no code stays one line, because a gap where a code would be
    // says something is missing when nothing is. Where the label IS
    // the code it is shown once and marked, as the order panel marks it.
    //
    // The code is what gets copied, for the reason the client's is. An
    // address without one copies its label, the only name it has, so every
    // row has something to paste.
    copyLabel: (order) => (addressOf(order).copies === "code" ? "address code" : "address"),
    copyText: (order) => addressOf(order).copyText,
    cell: (order) => {
      const address = addressOf(order);

      return (
        <>
          <span className="block leading-snug text-ink">{address.heading}</span>
          {address.headingIsCode && (
            <span className="block text-xs text-muted">ship-to code</span>
          )}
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

/**
 * The Next step column Acme asked for (decision log, 27 Nov 2026 D5), beside
 * the status it follows from: a Placed row offers Acknowledge order, an
 * Acknowledged row Mark as delivered, and a Delivered row nothing (three
 * statuses since 10 Dec 2026).
 *
 * A step that asks for a number opens a dialog for it: Acknowledge order needs
 * the SO number, and may carry a change to the quantities. A step that asks
 * for nothing happens on the spot: Mark as delivered is one click since
 * 14 Dec 2026 (D2), as Acme first asked on 27 Nov.
 *
 * Quiet by design: an outlined button in the row's own type size, so fifty
 * rows do not become fifty calls to action. The status pill beside it is
 * what carries the colour. Only shown to staff who may update a status; the
 * column disappears for anyone else rather than offering a button that fails.
 */
function nextStepColumn(query: OrderQuery): Column<OrderListItem> {
  return {
    key: "next",
    header: "Next step",
    align: "right",
    cell: (order) => {
      const step = nextStep(order.status);
      if (!step) return null;

      if (step.asks.length === 0) {
        return <OneClickStep reference={order.reference} label={step.label} />;
      }

      return (
        <ButtonLink
          href={ordersHref(query, { step: order.reference })}
          variant="secondary"
          size="sm"
          // Above the row's stretched link, as the copy control is.
          className="relative z-10 whitespace-nowrap"
          aria-label={`${step.label}: ${order.reference}`}
        >
          {step.label}
        </ButtonLink>
      );
    },
  };
}

export async function OrderBook({
  query,
  canUpdate,
}: {
  query: OrderQuery;
  /** Whether the viewer holds Update Order Status, which gates the column. */
  canUpdate: boolean;
}) {
  const { rows, total, page, pageSize } = await listOrders(query);
  const columns = canUpdate ? [...COLUMNS, nextStepColumn(query)] : COLUMNS;

  return (
    <Card>
      <DataTable
        caption="Orders, newest first"
        columns={columns}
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
