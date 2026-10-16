import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

/**
 * Dashboard stat card: a tinted icon tile, then a big Playfair number.
 *
 * The spec asks for five of these; the prototype inlined four.
 *
 * The tone is never decorative: it names what is being counted, with the same
 * colours the badges use. There is no grey tone, because grey would say
 * nothing.
 */
const tileVariants = cva(
  "mb-3.5 grid size-10 place-items-center rounded-icon",
  {
    variants: {
      tone: {
        warn: "bg-tint-warn text-warn",
        ok: "bg-tint-ok text-ok",
        info: "bg-tint-info text-info",
        gold: "bg-tint-gold text-gold-ink",
        violet: "bg-tint-violet text-violet",
      },
    },
    defaultVariants: { tone: "info" },
  },
);

export function KpiCard({
  label,
  value,
  icon: Icon,
  tone,
  href,
  hint,
}: VariantProps<typeof tileVariants> & {
  label: string;
  value: string | number;
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  /** Makes the card a link, e.g. "Waiting" -> orders filtered to Placed. */
  href?: string;
  hint?: string;
}) {
  const body = (
    <>
      {Icon && (
        <span className={tileVariants({ tone })}>
          <Icon size={19} />
        </span>
      )}
      <p className="font-display text-[28px] font-bold leading-none text-ink">
        {value}
      </p>
      <p className="mt-2 text-[12.5px] text-muted">{label}</p>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </>
  );

  const shell = cn(
    "block rounded-card border border-border bg-card p-5",
    href && "transition-colors hover:border-green",
  );

  return href ? (
    <Link href={href} className={shell}>
      {body}
    </Link>
  ) : (
    <div className={shell}>{body}</div>
  );
}
