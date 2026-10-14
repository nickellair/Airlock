import { connection } from "next/server";
import { BoxIcon, OrdersIcon, ShieldIcon, UsersIcon } from "@/components/icons";
import { KpiCard } from "@/components/ui/kpi-card";
import { getDashboardSummary } from "@/lib/data";

/**
 * The five numbers the spec puts at the top of the dashboard.
 *
 * "Today" and "this week" depend on the current date, so this is request-time
 * work — see the note in greeting.tsx.
 */
export async function KeyNumbers() {
  await connection();
  const summary = await getDashboardSummary(new Date());

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <KpiCard
        label="Orders today"
        value={summary.ordersToday}
        icon={OrdersIcon}
        tone="neutral"
      />
      <KpiCard
        label="Orders this week"
        value={summary.ordersThisWeek}
        icon={OrdersIcon}
        tone="neutral"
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
        href="/clients?status=active"
      />
      <KpiCard
        label="Total products"
        value={summary.totalProducts}
        icon={BoxIcon}
        tone="info"
        href="/products"
      />
    </div>
  );
}
