import { cn } from "@/lib/utils/cn";

/**
 * Thin table wrappers, for the two tables that need full control over their
 * cells (the approved-products price editor and the client-access list).
 * Everything else should use DataTable.
 *
 * Replaces the table-head class string the prototype repeated 6 times and the
 * `<th>` class repeated 23 times.
 */
export function Table({
  caption,
  className,
  children,
}: {
  /** Screen-reader description. Tables need one. */
  caption: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className={cn("w-full border-collapse text-left", className)}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Thead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="bg-table-head text-[11px] uppercase tracking-wide text-muted">
      {children}
    </thead>
  );
}

export function Th({
  align = "left",
  className,
  children,
  ...props
}: React.ComponentProps<"th"> & { align?: "left" | "right" | "center" }) {
  return (
    <th
      scope="col"
      className={cn(
        "px-5 py-3 font-semibold",
        align === "right" && "text-right",
        align === "center" && "text-center",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Tbody({ children }: { children: React.ReactNode }) {
  return <tbody>{children}</tbody>;
}

export function Tr({
  className,
  children,
  ...props
}: React.ComponentProps<"tr">) {
  return (
    <tr
      className={cn(
        "relative border-t border-border transition-colors hover:bg-sunken",
        className,
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

export function Td({
  align = "left",
  className,
  children,
  ...props
}: React.ComponentProps<"td"> & { align?: "left" | "right" | "center" }) {
  return (
    <td
      className={cn(
        "px-5 py-3 text-[13px] text-ink",
        align === "right" && "text-right",
        align === "center" && "text-center",
        className,
      )}
      {...props}
    >
      {children}
    </td>
  );
}
