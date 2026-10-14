import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function Page() {
  return (
    <Card>
      <EmptyState title="Products" hint="The catalogue with its division tabs and product panel lands here next." />
    </Card>
  );
}
