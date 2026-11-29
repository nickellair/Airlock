import { ERP_LINE_HEADER, erpLinesTsv, erpOrderLines } from "@app/contracts";
import { CopyTextButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/overlay";
import { Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui/table";
import { getOrder, type OrderQuery } from "@/lib/data";
import { ordersHref } from "./order-urls";

/**
 * Copy for ERP: an order's lines in the six columns Acme's ERP takes a sales
 * line in (decision log, 27 Nov 2026 D6), shown so they can be checked, and
 * copied tab-separated so they paste straight into a grid.
 *
 * Opened from the Items section of the order panel with ?copy=1 beside the
 * order's own param, and rendered instead of the drawer rather than on top of
 * it: the admin never stacks two modal dialogs, and Back returns to the panel
 * because closing drops only the `copy` param.
 */
export async function CopyOrderDialog({
  reference,
  query,
}: {
  reference: string;
  query: OrderQuery;
}) {
  const returnHref = ordersHref(query, { order: reference });
  const order = await getOrder(reference);

  if (!order) {
    return (
      <Dialog title="Order not found" returnHref={returnHref}>
        <p className="text-sm text-muted">
          {reference} does not exist. It may have been removed.
        </p>
      </Dialog>
    );
  }

  const rows = erpOrderLines(order);
  const [type, itemNo, description, unit, quantity, unitPrice] = ERP_LINE_HEADER;

  return (
    <Dialog
      title="Copy for ERP"
      subtitle={`${order.reference} · ${rows.length} ${rows.length === 1 ? "line" : "lines"}, as Acme's ERP takes them`}
      returnHref={returnHref}
      className="acme-dialog-wide"
      footer={
        <>
          <span className="mr-auto text-xs text-muted">
            Tab-separated, with the header row. Paste into the lines grid of the ERP.
          </span>
          <CopyTextButton value={erpLinesTsv(order)} label="order lines">
            Copy all
          </CopyTextButton>
        </>
      }
    >
      <div className="-mx-5 -my-4">
        <Table caption={`Lines of ${order.reference} for the ERP`}>
          <Thead>
            <Tr className="hover:bg-table-head">
              <Th>{type}</Th>
              <Th>{itemNo}</Th>
              <Th>{description}</Th>
              <Th>{unit}</Th>
              <Th align="right">{quantity}</Th>
              <Th align="right">{unitPrice}</Th>
            </Tr>
          </Thead>
          <Tbody>
            {rows.map((row, index) => (
              <Tr key={`${row.itemNo}-${index}`}>
                <Td className="text-muted">{row.type}</Td>
                <Td className="whitespace-nowrap font-semibold text-ink">{row.itemNo}</Td>
                <Td className="text-ink">{row.description}</Td>
                <Td className="whitespace-nowrap">{row.unitOfMeasure}</Td>
                <Td align="right" className="tabular-nums">{row.quantity}</Td>
                <Td align="right" className="tabular-nums">{row.unitPrice}</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </div>
    </Dialog>
  );
}
