import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";

export default function DashboardPage() {
  return (
    <Card>
      <EmptyState
        title="Dashboard"
        hint="Key numbers, recent orders and the catalogue snapshot land here next."
      />
    </Card>
  );
}
