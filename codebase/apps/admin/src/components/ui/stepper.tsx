import { cn } from "@/lib/utils/cn";

/**
 * Progress through a multi-step task: the 4-step client onboarding and the
 * 2-step add-products flow. Two bespoke copies in the prototype.
 */
export function Stepper({
  steps,
  current,
}: {
  steps: readonly string[];
  /** Zero-based index of the step being shown. */
  current: number;
}) {
  return (
    <ol className="flex gap-2" aria-label={`Step ${current + 1} of ${steps.length}`}>
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step} className="flex-1">
            <div
              className={cn(
                "h-1 rounded-full transition-colors",
                done || active ? "bg-green" : "bg-border",
              )}
            />
            <p
              className={cn(
                "mt-2 text-[11px] font-semibold uppercase tracking-[0.14em]",
                active ? "text-ink" : "text-muted",
              )}
              aria-current={active ? "step" : undefined}
            >
              {step}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
