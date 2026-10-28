import { CommandPalette } from "@/components/domain/command-palette/command-palette";
import { AccountMenu } from "./account-menu";

/**
 * The sticky header: page title, then the global search trigger and the
 * account menu.
 *
 * A server component, which is the whole point of `titleFor` below. The title
 * used to come from `usePathname()`, which made the only `h1` on the page
 * client-only: without JavaScript the document had no heading at all. The
 * path now arrives from middleware, so the heading is in the HTML.
 *
 * The map stays here, so adding a route is still one line.
 *
 * The prototype's "Live · Demo data" badge is deliberately not ported.
 *
 * Its colours come from `--*-top-bar` tokens rather than the general surface
 * ones, because the top bar is the only thing the three themes genuinely
 * disagree about: Semi-dark is defined as "green sidebar **and top bar**,
 * light content area", so this surface has to be able to move while the
 * cards behind it stay put.
 */
const TITLES: { prefix: string; title: string }[] = [
  { prefix: "/orders", title: "Orders" },
  { prefix: "/clients", title: "Clients" },
  { prefix: "/products", title: "Products" },
  { prefix: "/users", title: "Users" },
  { prefix: "/account", title: "Account" },
  { prefix: "/docs", title: "Docs" },
];

const HOME = { title: "Dashboard" };

/** The heading for a path. Exported so the server wrapper can resolve it. */
export function titleFor(pathname: string): string {
  const match = TITLES.find((entry) => pathname.startsWith(entry.prefix));

  return (match ?? HOME).title;
}

export function TopBar({
  title,
  name,
  role,
  onSignOut,
}: {
  title: string;
  name: string;
  role: string;
  onSignOut: () => void | Promise<void>;
}) {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-6 border-b border-border-top-bar bg-top-bar px-8 py-4">
      <h1 className="font-display text-[22px] leading-tight text-ink-top-bar">
        {title}
      </h1>

      <div className="flex items-center gap-3">
        <CommandPalette />
        <AccountMenu name={name} role={role} onSignOut={onSignOut} />
      </div>
    </header>
  );
}
