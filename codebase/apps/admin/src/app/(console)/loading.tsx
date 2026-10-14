import { Card } from "@/components/ui/card";

/** Shown while a console route's data resolves. */
export default function Loading() {
  return (
    <Card>
      <div className="space-y-3 p-5" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading</span>
        {[0, 1, 2, 3, 4].map((row) => (
          <div key={row} className="h-9 animate-pulse rounded-control bg-sunken" />
        ))}
      </div>
    </Card>
  );
}
