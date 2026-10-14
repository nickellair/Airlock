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
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils/cn";

/**
 * The deep-green sidebar, with a gold marker on the active item.
 *
 * A client component only because it needs the current path to mark the active
 * link. Everything it renders is static.
 *
 * Announcements is in the spec but has no prototype design, so it is not here
 * yet — see the out-of-scope note in the README.
 */
interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  /** Shown as a gold badge, e.g. orders waiting to be acknowledged. */
  badge?: number;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

export function Sidebar({ awaitingCount }: { awaitingCount: number }) {
  const pathname = usePathname();

  const groups: NavGroup[] = [
    {
      heading: "Overview",
      items: [{ href: "/", label: "Dashboard", icon: GridIcon }],
    },
    {
      heading: "Clients & catalogue",
      items: [
        { href: "/orders", label: "Orders", icon: OrdersIcon, badge: awaitingCount },
        { href: "/clients", label: "Clients", icon: UsersIcon },
        { href: "/products", label: "Products", icon: BoxIcon },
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
    <div className="flex h-full w-[232px] flex-none flex-col bg-gradient-to-b from-green to-green-deep text-nav-text">
      <div className="px-5 py-6">
        <p className="font-display text-lg font-bold text-white">airlock</p>
        <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-nav-dim">
          Admin panel
        </p>
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
        {groups.map((group) => (
          <div key={group.heading} className="mb-5">
            <h2 className="px-2 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-nav-dim">
              {group.heading}
            </h2>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-control px-2.5 py-2 text-[13px] font-semibold transition-colors",
                        active
                          ? "bg-white/10 text-white shadow-[inset_3px_0_0_var(--acme-gold)]"
                          : "text-nav-muted hover:bg-white/5 hover:text-white",
                      )}
                    >
                      <Icon size={16} />
                      <span className="flex-1">{item.label}</span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="rounded-full bg-gold px-1.5 py-0.5 text-[10.5px] font-bold text-on-gold">
                          {item.badge}
                          <span className="sr-only">
                            {" "}
                            orders waiting for acknowledgement
                          </span>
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

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 px-1.5 py-1">
          <Avatar name="Sam Carter" size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-white">
              Sam Carter
            </p>
            <p className="truncate text-[11px] text-nav-dim">Administrator</p>
          </div>
          <Link
            href="/sign-in"
            aria-label="Sign out"
            className="rounded-icon p-1.5 text-nav-muted transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOutIcon size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
