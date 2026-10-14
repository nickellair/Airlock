import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function Page() {
  return (
    <Card>
      <EmptyState title="Orders" hint="The order book, with the order panel, lands here next." />
    </Card>
  );
}
