import { Suspense } from "react";
import { CatalogueSnapshot } from "./_components/catalogue-snapshot";
import { Greeting } from "./_components/greeting";
import { KeyNumbers } from "./_components/key-numbers";
import { QuickActions } from "./_components/quick-actions";
import { RecentOrders } from "./_components/recent-orders";
import {
  CardsSkeleton,
  LineSkeleton,
  TableSkeleton,
} from "./_components/section-skeleton";

/**
 * The dashboard: the spec's four blocks (key numbers, recent orders,
 * catalogue snapshot, quick actions) under a greeting.
 *
 * Every section is wrapped in its own Suspense boundary rather than the page
 * awaiting all of them. Two reasons: the page frame stays in the prerendered
 * static shell so it paints instantly, and a slow section cannot hold up the
 * rest once this data comes from a real API over the network.
 */
export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<LineSkeleton />}>
        <Greeting />
      </Suspense>

      <Suspense fallback={<CardsSkeleton count={5} />}>
        <KeyNumbers />
      </Suspense>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Suspense fallback={<TableSkeleton title="Recent orders" />}>
            <RecentOrders />
          </Suspense>
        </div>

        <div className="space-y-6">
          <Suspense fallback={<TableSkeleton title="Catalogue" rows={3} />}>
            <CatalogueSnapshot />
          </Suspense>

          <Suspense fallback={<TableSkeleton title="Quick actions" rows={3} />}>
            <QuickActions />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
