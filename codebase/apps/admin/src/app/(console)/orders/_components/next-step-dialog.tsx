import { nextStep } from "@app/contracts";
import { StatusPill } from "@/components/domain/orders/status-pill";
import { Dialog } from "@/components/ui/overlay";
import { can, type Session } from "@/lib/auth/session";
import { getOrder, type OrderQuery } from "@/lib/data";
import { revisableLines } from "@/lib/domain/revisable-lines";
import { NextStepForm } from "./next-step-form";
import { OrderIdentity } from "./order-identity";
import { ordersHref } from "./order-urls";

/**
 * One step for one order, opened from the book's Next step column.
 *
 * For a step that asks for something, which since 14 Dec 2026 means
 * Acknowledge order (the SO number, and perhaps changed quantities). Mark as
 * delivered asks for nothing and is one click from the book instead. This is
 * the same form the panel shows, with nothing else around it, and it closes
 * itself when the step is saved. Centred rather than a drawer because it is one short task,
 * not an inspection.
 *
 * Rendered only when the URL names it (?step=AC-…), like every overlay here.
 */
export async function NextStepDialog({
  reference,
  query,
  session,
}: {
  reference: string;
  query: OrderQuery;
  session: Session;
}) {
  const returnHref = ordersHref(query);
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

  const step = nextStep(order.status);

  return (
    <Dialog
      title={step?.label ?? "Nothing left to do"}
      subtitle={
        <OrderIdentity
          reference={order.reference}
          clientCode={order.clientCode}
          address={order.address}
          placedAt={order.placedAt}
        />
      }
      returnHref={returnHref}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 text-[13px]">
          <span className="text-muted">Status</span>
          <StatusPill status={order.status} />
        </div>

        <NextStepForm
          reference={order.reference}
          status={order.status}
          canUpdate={can(session, "updateOrderStatus")}
          lines={revisableLines(order)}
          returnHref={returnHref}
        />
      </div>
    </Dialog>
  );
}
