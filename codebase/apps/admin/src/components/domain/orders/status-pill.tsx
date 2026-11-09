import type { OrderStatus } from "@app/contracts";
import { statusStep, type StatusTone } from "@/lib/domain/order-status";
import { Badge } from "@/components/ui/badge";

/**
 * The order status, shown the way the wiki insists on everywhere.
 *
 * Note this corrects the prototype, which displayed "Requested" and
 * "Confirmed" and had no Dispatched state at all. The four names are fixed
 * product vocabulary, so the labels come from the domain module.
 */
const TONE_TO_BADGE = {
  warn: "warn",
  ok: "green",
  info: "info",
  done: "done",
} as const satisfies Record<StatusTone, "warn" | "green" | "info" | "done">;

export function StatusPill({ status }: { status: OrderStatus }) {
  const step = statusStep(status);

  return (
    <Badge tone={TONE_TO_BADGE[step.tone]} size="md">
      {/* The closed order carries a tick, per the look-and-feel rules. Keyed
          on the tone, so the tick and the filled colours stay one decision. */}
      {step.tone === "done" && <span aria-hidden="true">✓&nbsp;</span>}
      {step.label}
    </Badge>
  );
}
