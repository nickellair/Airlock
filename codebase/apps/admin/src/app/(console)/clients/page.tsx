import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function Page() {
  return (
    <Card>
      <EmptyState title="Clients" hint="The client list, onboarding wizard and client page land here next." />
    </Card>
  );
}
