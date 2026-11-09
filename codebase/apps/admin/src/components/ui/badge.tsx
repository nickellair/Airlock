import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

/**
 * Small tinted label: divisions, roles, "Custom" prices, search-result kinds.
 *
 * Replaces three separate hardcoded lookup maps in the prototype
 * (DIVISION_STYLE, ROLE_CLS, KIND_META) that between them carried about a
 * dozen off-token hex pairs.
 */
const badgeVariants = cva(
  "inline-flex items-center rounded-full font-semibold whitespace-nowrap",
  {
    variants: {
      tone: {
        neutral: "bg-tint-neutral text-muted",
        green: "bg-tint-ok text-ok",
        /* Filled, not tinted: the one badge that closes something. */
        done: "bg-tint-done text-on-dark",
        gold: "bg-tint-gold text-gold-ink",
        violet: "bg-tint-violet text-violet",
        info: "bg-tint-info text-info",
        warn: "bg-tint-warn text-warn",
        danger: "bg-tint-danger text-danger",
      },
      size: {
        sm: "px-2 py-0.5 text-[10.5px]",
        md: "px-2.5 py-1 text-[11.5px]",
      },
    },
    defaultVariants: { tone: "neutral", size: "sm" },
  },
);

export function Badge({
  tone,
  size,
  className,
  children,
}: VariantProps<typeof badgeVariants> & {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span className={cn(badgeVariants({ tone, size }), className)}>
      {children}
    </span>
  );
}
