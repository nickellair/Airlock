"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BoxIcon,
  GridIcon,
  OrdersIcon,
  PhoneIcon,
  ShieldIcon,
  UsersIcon,
} from "@/components/icons";
import { BrandMark } from "@/components/ui/brand-mark";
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
  counts,
  showClients = true,
  showProducts = true,
  showUsers,
}: {
  counts: SidebarCounts;
  /** Clients needs Manage Clients; anyone else would be refused by the API. */
  showClients?: boolean;
  /**
   * Products needs Manage Products or Manage Pricing (CATALOGUE_READERS).
   * Offering it to anyone else leads to a screen that refuses them.
   */
  showProducts?: boolean;
  /** The Users screen is manageUsers only; offering it to others is a 403. */
  showUsers: boolean;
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
        ...(showClients
          ? [{ href: "/clients", label: "Clients", icon: UsersIcon, count: counts.clients }]
          : []),
        ...(showProducts
          ? [{ href: "/products", label: "Products", icon: BoxIcon, count: counts.products }]
          : []),
      ],
    },
    {
      heading: "Administration",
      items: [
        ...(showUsers ? [{ href: "/users", label: "Users", icon: ShieldIcon }] : []),
        // Everyone may look; only an Administrator may change it.
        { href: "/contact", label: "Contact details", icon: PhoneIcon },
      ],
    },
  ].filter((group) => group.items.length > 0);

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
                      // What the walkthrough lights up.
                      data-tour={item.href}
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

    </div>
  );
}
