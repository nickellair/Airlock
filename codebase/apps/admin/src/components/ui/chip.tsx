import Link from "next/link";
import { cn } from "@/lib/utils/cn";

/**
 * Pill filter: white normally, green when selected. Used for order-status
 * filters and product division tabs — two near-identical copies in the
 * prototype.
 *
 * Renders as a link because filters live in the URL, which means filtering
 * needs no client state and is shareable. `aria-current` tells a screen reader
 * which one is active.
 */
export function ChipLink({
  href,
  active,
  count,
  children,
}: {
  href: string;
  active: boolean;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2",
        "text-[12.5px] font-semibold transition-colors",
        active
          ? "border-green bg-green text-white"
          : "border-border bg-card text-muted hover:border-green hover:text-green",
      )}
    >
      {children}
      {count !== undefined && (
        <span className={cn("text-[11px]", active ? "text-white/70" : "text-muted")}>
          {count}
        </span>
      )}
    </Link>
  );
}
