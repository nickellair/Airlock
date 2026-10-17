"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BoxIcon,
  GridIcon,
  LogOutIcon,
  OrdersIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/icons";
import { BrandMark } from "@/components/ui/brand-mark";
import { initial } from "@/lib/format";
import { cn } from "@/lib/utils/cn";

/**
 * The deep-green sidebar, with a gold wash and marker on the active item.
 *
 * A client component only because it needs the current path to mark the active
 * link. Everything it renders is static.
 *
 * Announcements is in the spec but has no prototype design, so it is not here
 * yet — see the out-of-scope note in the README. The prototype also had a
 * "Back to overview" link out to its presentation shell, which this app has no
 * equivalent of.
 */
interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  /** A count beside the label, shown even when it is zero. */
  count?: number;
  /** Turns the count gold above zero, because it is work waiting to be done. */
  needsAttention?: boolean;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

export interface SidebarCounts {
  awaiting: number;
  clients: number;
  products: number;
}

export function Sidebar({
  name,
  role,
  counts,
  onSignOut,
}: {
  name: string;
  role: string;
  counts: SidebarCounts;
  /** The sign-out Server Action, passed in so this stays presentational. */
  onSignOut: () => void | Promise<void>;
}) {
  const pathname = usePathname();

  const groups: NavGroup[] = [
    {
      heading: "Overview",
      items: [
        { href: "/", label: "Dashboard", icon: GridIcon },
        {
          href: "/orders",
          label: "Orders",
          icon: OrdersIcon,
          count: counts.awaiting,
          needsAttention: true,
        },
      ],
    },
    {
      heading: "Catalogue & clients",
      items: [
        { href: "/clients", label: "Clients", icon: UsersIcon, count: counts.clients },
        { href: "/products", label: "Products", icon: BoxIcon, count: counts.products },
      ],
    },
    {
      heading: "Administration",
      items: [{ href: "/users", label: "Users", icon: ShieldIcon }],
    },
  ];

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  return (
    <div className="flex h-full w-[260px] flex-none flex-col bg-gradient-to-b from-green to-green-deep text-nav-text">
      <div className="border-b border-white/10 px-5 py-5">
        <BrandMark size="sm" subtitle="ADMIN CONSOLE" />
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.heading}>
            <h2 className="px-3 pb-2 pt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-nav-dim">
              {group.heading}
            </h2>
            <ul>
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                const gold = item.needsAttention && (item.count ?? 0) > 0;

                return (
                  <li key={item.href} className="mb-1">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-icon px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                        active
                          ? "bg-gradient-to-r from-gold/20 to-gold/5 text-white shadow-[inset_3px_0_0_var(--acme-gold)]"
                          : "hover:bg-white/5 hover:text-white",
                      )}
                    >
                      <Icon size={18} />
                      <span className="flex-1">{item.label}</span>
                      {item.count !== undefined && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-bold",
                            gold ? "bg-gold text-on-gold" : "bg-white/12 text-white",
                          )}
                        >
                          {item.count}
                          {item.needsAttention && (
                            <span className="sr-only">
                              {" "}
                              orders waiting for acknowledgement
                            </span>
                          )}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="flex items-center gap-2 border-t border-white/10 px-3 py-4">
        {/*
          The spec opens My account "from the user card in the sidebar", so
          the card itself is the link rather than carrying a separate button.
        */}
        <Link
          href="/account"
          aria-current={pathname === "/account" ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-1.5 transition-colors",
            pathname === "/account" ? "bg-white/10" : "hover:bg-white/5",
          )}
        >
          <span
            aria-hidden="true"
            className="grid size-9 flex-none place-items-center rounded-icon bg-gold text-[12px] font-extrabold text-on-gold"
          >
            {initial(name)}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[13px] font-bold text-white">
              {name}
            </span>
            <span className="block truncate text-[10.5px] text-nav-muted">
              {role}
            </span>
          </span>
        </Link>

        {/*
          A form, not a link: signing out revokes the session at the API and
          clears the cookie, which is a write. The prototype's link only
          looked like it did something.
        */}
        <form action={onSignOut}>
          <button
            type="submit"
            aria-label="Sign out"
            className="flex-none rounded-control p-2 text-nav-muted transition-colors hover:bg-white/5 hover:text-white"
          >
            <LogOutIcon size={17} />
          </button>
        </form>
      </div>
    </div>
  );
}
