import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { Eyebrow } from "./eyebrow";

/**
 * Dashboard stat card: muted label, big Playfair number.
 * The spec needs five of these; the prototype inlined four.
 */
export function KpiCard({
  label,
  value,
  href,
  hint,
}: {
  label: string;
  value: string | number;
  /** Makes the card a link, e.g. "Waiting for acknowledgement" -> filtered orders. */
  href?: string;
  hint?: string;
}) {
  const body = (
    <>
      <Eyebrow>{label}</Eyebrow>
      <p className="mt-2 font-display text-[28px] font-bold leading-none text-ink">
        {value}
      </p>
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
