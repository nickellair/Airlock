import { cn } from "@/lib/utils/cn";

/**
 * Replaces the card shell string the prototype repeated 6 times.
 *
 * Uses `rounded-card` (15px, from the design skill) rather than the
 * `rounded-2xl` / `rounded-[22px]` the prototype drifted to.
 */
export function Card({
  title,
  action,
  padded = false,
  className,
  children,
}: {
  title?: string;
  action?: React.ReactNode;
  /** Set for prose and forms; leave off when the child is a table. */
  padded?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-card border border-border bg-card",
        className,
      )}
    >
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <h2 className="text-[15px] font-bold text-ink">{title}</h2>
          {action}
        </header>
      )}
      <div className={cn(padded && "p-5")}>{children}</div>
    </section>
  );
}
