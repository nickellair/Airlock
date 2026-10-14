import { cn } from "@/lib/utils/cn";

/**
 * The row above a table: search on the left, filters and actions on the right.
 * Repeated in Orders, Clients and Products in the prototype.
 */
export function Toolbar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 pb-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
