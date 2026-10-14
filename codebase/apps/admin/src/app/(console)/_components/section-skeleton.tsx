import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";

/**
 * Placeholder shown while a dashboard section resolves.
 *
 * Each section has its own Suspense boundary so the static shell — headings
 * and card frames — paints immediately, and only the request-time parts wait.
 */
export function CardsSkeleton({ count }: { count: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5" aria-busy="true">
      <span className="sr-only">Loading key numbers</span>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="h-[132px] animate-pulse rounded-card border border-border bg-card"
        />
      ))}
    </div>
  );
}

export function TableSkeleton({
  title,
  rows = 5,
}: {
  title: string;
  rows?: number;
}) {
  return (
    <Card title={title}>
      <div className="space-y-2 p-5" aria-busy="true">
        <span className="sr-only">Loading {title.toLowerCase()}</span>
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className={cn("h-8 animate-pulse rounded-control bg-sunken")}
          />
        ))}
      </div>
    </Card>
  );
}

export function LineSkeleton() {
  return (
    <div aria-busy="true">
      <span className="sr-only">Loading</span>
      <div className="h-6 w-56 animate-pulse rounded-control bg-sunken" />
      <div className="mt-2 h-4 w-32 animate-pulse rounded-control bg-sunken" />
    </div>
  );
}
