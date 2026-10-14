import { cn } from "@/lib/utils/cn";

/**
 * The small uppercase label above a section, e.g. "YOUR REFERENCE".
 * The prototype wrote this class string out roughly 15 times.
 *
 * Kept at 11px: the design skill sets that floor, and the prototype dropped to
 * 10px in places, which is too small to read comfortably.
 */
export function Eyebrow({
  as: Tag = "p",
  className,
  children,
}: {
  as?: "p" | "h2" | "h3" | "span" | "legend";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "text-[11px] font-semibold uppercase tracking-[0.18em] text-muted",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
