import type { Role } from "@app/contracts";
import { Badge } from "@/components/ui/badge";

/**
 * Roles are fixed — there are no custom roles — and each has its own colour in
 * the approved design, so a role is recognisable before the word is read.
 */
const TONE: Record<Role, "violet" | "green" | "info"> = {
  Administrator: "violet",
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
