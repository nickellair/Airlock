import { statusStep, type OrderStatus } from "@app/contracts";
import { Pill } from "@/components/ui";
import { toneColors } from "@/theme";

/**
 * An order's status.
 *
 * Both the label and the colour come from ORDER_STATUS_FLOW, so the four
 * names stay identical across the customer app, the admin panel and Acme's
 * emails — the wiki is explicit that they are shared vocabulary.
 *
 * Keyed by TONE rather than by status: if decision D7 collapses the flow to
 * Placed and Delivered, that array shrinks and nothing here changes.
 *
 * It uses `label`, not `clientLabel`. The latter reads "Placed · waiting for
 * Acme", which is right for a timeline row with room to breathe and far too
 * long for a 9.5pt chip. The longer wording appears on the order detail.
 */
export function StatusPill({ status }: { status: OrderStatus }) {
  const step = statusStep(status);
  return <Pill label={step.label} {...toneColors[step.tone]} />;
}
