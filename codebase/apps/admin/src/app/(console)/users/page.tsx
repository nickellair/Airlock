import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function Page() {
  return (
    <Card>
      <EmptyState title="Users" hint="Acme staff, roles and permission switches land here next." />
    </Card>
  );
}
