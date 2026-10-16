import { cn } from "@/lib/utils/cn";

/**
 * The gold "Acme" tile, with an optional wordmark beside it.
 *
 * It appears on the sign-in screen and in the sidebar in the approved design.
 * It is one component because it drifted apart when it was not: the sidebar
 * had no tile at all, and the two used different wordmark sizes.
 */
export function BrandMark({
  size = "md",
  subtitle,
  className,
}: {
  size?: "sm" | "md";
  /** The small spaced caption under the name, e.g. "ADMIN CONSOLE". */
  subtitle?: string;
  className?: string;
}) {
  const large = size === "md";

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "grid flex-none place-items-center rounded-icon",
          "bg-gradient-to-br from-gold to-gold-dk font-display font-bold text-on-gold",
          large ? "size-12 text-lg" : "size-10 text-base",
        )}
      >
        Acme
      </span>

      <span className="leading-tight">
        <span
          className={cn(
            "block text-on-dark",
            large
              ? "font-display text-[17px] font-semibold"
              : "text-[15px] font-bold",
          )}
        >
          airlock
        </span>
        {subtitle && (
          <span className="block text-[10px] tracking-[0.18em] text-nav-muted">
            {subtitle}
          </span>
        )}
      </span>
    </div>
  );
}
