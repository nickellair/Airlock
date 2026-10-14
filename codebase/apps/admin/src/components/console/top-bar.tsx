"use client";

import { usePathname } from "next/navigation";
import { CommandPalette } from "@/components/domain/command-palette/command-palette";

/**
 * The sticky header: page title, then the global search trigger.
 *
 * The title comes from the path rather than being passed down, because a
 * layout cannot read its children's data. Keeping the map here means adding a
 * route is one line.
 *
 * The prototype's "Live · Demo data" badge is deliberately not ported.
 */
const TITLES: { prefix: string; title: string; subtitle: string }[] = [
  { prefix: "/orders", title: "Orders", subtitle: "Every order, newest first" },
  { prefix: "/clients", title: "Clients", subtitle: "Accounts, branches and approved ranges" },
  { prefix: "/products", title: "Products", subtitle: "The catalogue clients order from" },
  { prefix: "/users", title: "Users", subtitle: "Acme staff and what they can do" },
];

const HOME = { title: "Dashboard", subtitle: "Today at Acme Foods" };

export function TopBar() {
  const pathname = usePathname();
  const match = TITLES.find((entry) => pathname.startsWith(entry.prefix));
  const { title, subtitle } = match ?? HOME;

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-6 border-b border-border bg-page/85 px-8 py-4 backdrop-blur">
      <div>
        <h1 className="font-display text-[22px] font-bold leading-tight text-ink">
          {title}
        </h1>
        <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
      </div>

      <CommandPalette />
    </header>
  );
}
