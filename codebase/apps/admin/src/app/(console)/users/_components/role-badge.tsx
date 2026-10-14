import type { Role } from "@app/contracts";
import { Badge } from "@/components/ui/badge";

/** Roles are fixed — there are no custom roles. */
const TONE: Record<Role, "info" | "green" | "neutral"> = {
  Administrator: "neutral",
  Sales: "green",
  Operations: "info",
};

export function RoleBadge({ role }: { role: Role }) {
  return (
    <Badge tone={TONE[role]} size="md">
      {role}
    </Badge>
  );
}
