"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

export interface TabItem {
  href: string;
  label: string;
  count?: number;
  /**
   * Set this when the tabs are distinguished by a search param rather than a
   * path, as the product panel's are. Otherwise the active tab is worked out
   * from the current pathname.
   */
  active?: boolean;
}

/**
 * Underlined tab bar. Two bespoke copies in the prototype (client page and
 * product panel).
 *
 * Tabs are links, not state: a client's Approved products tab is its own route
 * so it can be linked to, refreshed and paginated independently. This is a
 * client component purely so it can mark the active one.
 */
export function Tabs({
  items,
  label,
}: {
  items: readonly TabItem[];
  /** Describes the tab set, e.g. "Client sections". */
  label: string;
}) {
  const pathname = usePathname();
  const explicit = items.some((item) => item.active !== undefined);

  return (
    <nav aria-label={label} className="border-b border-border">
      <ul className="flex gap-6 px-5">
        {items.map((item) => {
          const active = explicit
            ? item.active === true
            : pathname === item.href.split("?").at(0);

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
