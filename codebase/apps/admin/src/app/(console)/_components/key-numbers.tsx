import { connection } from "next/server";
import { BoxIcon, OrdersIcon, ShieldIcon, UsersIcon } from "@/components/icons";
import { KpiCard } from "@/components/ui/kpi-card";
import { can, canSeeCatalogue, requireSession } from "@/lib/auth/session";
import { getDashboardSummary } from "@/lib/data";

/**
 * The five numbers the spec puts at the top of the dashboard.
 *
 * "Today" and "this week" are Dubai days, decided by the API. They still
 * depend on the current time, so this stays request-time work — see the note
 * in greeting.tsx.
 */
export async function KeyNumbers() {
  await connection();
  // The session first, on its own: with an expired cookie the redirect must
  // win over the summary's 401 (see console-sidebar.tsx).
  const session = await requireSession();
  const summary = await getDashboardSummary();
  // A card links only where the reader can go: the Clients and Products
  // screens refuse anyone without their switches. The numbers still show.

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <KpiCard
        label="Orders today"
        value={summary.ordersToday}
        icon={OrdersIcon}
        tone="info"
      />
      <KpiCard
        label="Orders this week"
        value={summary.ordersThisWeek}
        icon={OrdersIcon}
        tone="info"
      />
      <KpiCard
        label="Waiting for acknowledgement"
        value={summary.awaitingAcknowledgement}
        icon={ShieldIcon}
        tone="warn"
        href="/orders?status=placed"
      />
      <KpiCard
        label="Active clients"
        value={summary.activeClients}
        icon={UsersIcon}
        tone="ok"
        href={can(session, "manageClients") ? "/clients?status=active" : undefined}
      />
      <KpiCard
        label="Total products"
        value={summary.totalProducts}
        icon={BoxIcon}
        tone="gold"
        href={canSeeCatalogue(session) ? "/products" : undefined}
      />
    </div>
  );
}
