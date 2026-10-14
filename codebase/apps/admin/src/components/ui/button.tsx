import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

/**
 * Replaces the green-CTA class string the prototype repeated 10 times across
 * 5 files, plus its bespoke disabled-state ternaries.
 *
 * Only one `gold` button belongs on a screen — it is the single main action.
 * Gold is an accent, never a large fill.
 */
const buttonVariants = cva(
  cn(
    "inline-flex items-center justify-center gap-2 rounded-control font-semibold",
    "transition-[background-color,border-color,color,transform] duration-150",
    // Every button reacts to a press. The prototype only did this once.
    "active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
  ),
  {
    variants: {
      variant: {
        gold: "bg-gradient-to-br from-gold to-gold-dk text-on-gold shadow-gold hover:brightness-[1.03]",
        primary:
          "bg-gradient-to-br from-green to-green-2 text-white hover:brightness-110",
        secondary:
          "border border-border bg-card text-ink hover:border-green hover:text-green",
        ghost: "text-muted hover:bg-sunken hover:text-ink",
        danger: "bg-danger text-white hover:brightness-110",
      },
      size: {
        sm: "px-3 py-1.5 text-xs",
        md: "px-4 py-2.5 text-[13.5px]",
      },
    },
    defaultVariants: { variant: "secondary", size: "md" },
  },
);

type ButtonVariants = VariantProps<typeof buttonVariants>;

export function Button({
  variant,
  size,
  className,
  ...props
}: React.ComponentProps<"button"> & ButtonVariants) {
  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

/**
 * A link that looks like a button. Separate component rather than an `asChild`
 * prop: one fewer abstraction to understand, and it keeps `next/link` typing.
 */
export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: React.ComponentProps<typeof Link> & ButtonVariants) {
  return (
    <Link
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
