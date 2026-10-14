import { ChipLink } from "@/components/ui/chip";
import { ORDER_STATUS_FLOW } from "@/lib/domain/order-status";
import type { OrderStatus } from "@app/contracts";

/**
 * Status filter chips.
 *
 * Links rather than buttons, because the filter lives in the URL. That keeps
 * the table a server component, makes a filtered view shareable, and means the
 * dashboard can deep-link straight to "waiting for acknowledgement".
 */
export function OrderFilters({
  active,
  counts,
}: {
  active: OrderStatus | undefined;
  counts: { total: number; byStatus: Record<OrderStatus, number> };
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ChipLink href="/orders" active={active === undefined} count={counts.total}>
        All
      </ChipLink>

      {ORDER_STATUS_FLOW.map((step) => (
        <ChipLink
          key={step.id}
          href={`/orders?status=${step.id}`}
          active={active === step.id}
          count={counts.byStatus[step.id]}
        >
          {step.label}
        </ChipLink>
      ))}
    </div>
  );
}
