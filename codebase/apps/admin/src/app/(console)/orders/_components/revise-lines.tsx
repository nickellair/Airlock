"use client";

import { orderTotals } from "@app/contracts";
import { Money } from "@/components/ui/money";
import { Input } from "@/components/ui/field";
import { cn } from "@/lib/utils/cn";

/**
 * Reducing an order while acknowledging it, when Acme cannot ship it in full.
 *
 * Presentational: the form owns the staged quantities, because it also needs
 * them for the submit label and the hidden field. This renders them and says
 * what they cost.
 *
 * A bounded number input rather than a plus/minus pair. Staff here are working
 * from a warehouse shortfall and already know the number, so typing 8 beats
 * four taps, and `min`/`max` make the "only downwards" rule a property of the
 * control instead of a message after the fact. The server enforces it again
 * regardless: this is convenience, not validation.
 */
export interface RevisableLine {
  position: number;
  name: string;
  unit: string;
  quantity: number;
  unitPriceFils: number;
}

export function ReviseLines({
  lines,
  staged,
  onSet,
}: {
  lines: readonly RevisableLine[];
  /** Position to its new quantity. A line that is absent is untouched. */
  staged: ReadonlyMap<number, number>;
  onSet: (position: number, quantity: number | undefined) => void;
}) {
  const before = orderTotals(lines);
  const after = orderTotals(
    lines
      .map((line) => ({
        quantity: staged.get(line.position) ?? line.quantity,
        unitPriceFils: line.unitPriceFils,
      }))
      .filter((line) => line.quantity > 0),
  );

  const changed = lines.filter((line) => staged.has(line.position));
  const withdrawn = changed.filter((line) => staged.get(line.position) === 0);

  return (
    <div className="rounded-card border border-border bg-sunken p-3">
      <ul className="space-y-2.5">
        {lines.map((line) => {
          const next = staged.get(line.position);
          const isWithdrawn = next === 0;

          return (
            <li key={line.position} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "truncate text-[13px] font-semibold leading-snug text-ink",
                    // Struck through only while staged. Once submitted the
                    // line is gone from the order entirely.
                    isWithdrawn && "line-through",
                  )}
                >
                  {line.name}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {isWithdrawn
                    ? "Withdrawn from this order"
                    : `Ordered ${line.quantity} ${line.unit}`}
                </p>
              </div>

              <Input
                type="number"
                inputMode="numeric"
                min={0}
                max={line.quantity}
                step={1}
                value={next ?? line.quantity}
                aria-label={`Quantity of ${line.name} Acme can supply, out of ${line.quantity} ${line.unit}`}
                className="w-20 text-right tabular-nums"
                onChange={(event) => {
                  const parsed = Number(event.target.value);

                  // An empty or nonsense box means "no change yet" rather than
                  // zero, which would read as a withdrawal nobody asked for.
                  if (!Number.isInteger(parsed) || parsed < 0) {
                    onSet(line.position, undefined);
                    return;
                  }

                  const clamped = Math.min(parsed, line.quantity);
                  onSet(
                    line.position,
                    clamped === line.quantity ? undefined : clamped,
                  );
                }}
              />
            </li>
          );
        })}
      </ul>

      {/*
        The consequence, in the only unit the client will care about. Shown
        only once something is staged, so the panel stays quiet until there is
        something to say.
      */}
      {changed.length > 0 && (
        <dl className="mt-3 space-y-1 border-t border-dashed border-border pt-2.5 text-xs">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Changing</dt>
            <dd className="font-semibold text-ink">
              {changed.length} {changed.length === 1 ? "item" : "items"}
              {withdrawn.length > 0 && `, ${withdrawn.length} withdrawn`}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Estimated total</dt>
            <dd className="font-semibold text-ink">
              <span className="text-muted line-through">
                <Money fils={before.totalFils} />
              </span>{" "}
              <Money fils={after.totalFils} />
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
