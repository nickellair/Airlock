import { formatAed } from "@/lib/format";
import { cn } from "@/lib/utils/cn";

/**
 * Money is always rendered through here, so "AED" placement and decimals stay
 * consistent and prices never look editable or discounted.
 */
export function Money({
  fils,
  className,
  locked = false,
}: {
  fils: number;
  className?: string;
  /** Shows the lock the look-and-feel rules ask for on a fixed price. */
  locked?: boolean;
}) {
  return (
    <span className={cn("tabular-nums", className)}>
      {formatAed(fils)}
      {locked && (
        <span className="ml-1 text-[10px] text-muted">
          <span aria-hidden="true">🔒</span>
          <span className="sr-only">fixed price</span>
        </span>
      )}
    </span>
  );
}
