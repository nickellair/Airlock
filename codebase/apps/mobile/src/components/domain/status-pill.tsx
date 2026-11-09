import { statusStep, type OrderStatus } from "@app/contracts";
import { Pill } from "@/components/ui";
import { CheckIcon } from "@/components/icons";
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
 *
 * The closed order carries a tick, as the look-and-feel table asks. Both the
 * tick and the filled colours hang off the one `done` tone, so the shape and
 * the colour cannot drift apart, and the shape is what carries the meaning
 * where colour cannot: in greyscale, and to anyone who finds two greens hard
 * to tell apart. The timeline already works this way.
 */
export function StatusPill({ status }: { status: OrderStatus }) {
  const step = statusStep(status);
  const tone = toneColors[step.tone];

  return (
    <Pill
      label={step.label}
      {...tone}
      icon={
        step.tone === "done" ? (
          <CheckIcon size={11} color={tone.fg} />
        ) : undefined
      }
    />
  );
}
