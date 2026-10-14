import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export interface TabItem {
  href: string;
  label: string;
  count?: number;
}

/**
 * Underlined tab bar. Two bespoke copies in the prototype (client page and
 * product panel).
 *
 * Tabs are links, not state: a client's Approved products tab is its own route
 * so it can be linked to, refreshed and paginated independently.
 */
export function Tabs({
  items,
  activeHref,
  label,
}: {
  items: readonly TabItem[];
  activeHref: string;
  /** Describes the tab set, e.g. "Client sections". */
  label: string;
}) {
  return (
    <nav aria-label={label} className="border-b border-border">
      <ul className="flex gap-6 px-5">
        {items.map((item) => {
          const active = item.href === activeHref;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px block border-b-2 pb-2.5 pt-3 text-[13px] font-semibold transition-colors",
                  active
                    ? "border-green text-green"
                    : "border-transparent text-muted hover:text-ink",
                )}
              >
                {item.label}
                {item.count !== undefined && (
                  <span className="ml-1.5 text-[11px] text-muted">
                    {item.count}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
