import { initial } from "@/lib/format";
import { cn } from "@/lib/utils/cn";

/** The green initial block used for clients and staff. Four copies inlined in
 *  the prototype. */
export function Avatar({
  name,
  size = "md",
  className,
}: {
  name: string;
  size?: "sm" | "md";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex flex-none items-center justify-center rounded-icon-sm",
        "bg-gradient-to-br from-green to-green-2 font-bold text-white",
        size === "sm" ? "size-7 text-[11px]" : "size-9 text-[13px]",
        className,
      )}
    >
      {initial(name)}
    </span>
  );
}
