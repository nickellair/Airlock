import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { DateText } from "@/components/ui/date-text";
import type { StaffRow } from "@/lib/data";
import { RoleBadge } from "./role-badge";

const COLUMNS: Column<StaffRow>[] = [
  {
    key: "name",
    header: "Name",
    cell: (member) => (
      <span className="flex items-center gap-2.5">
        <Avatar name={member.name} size="sm" />
        <span>
          <span className="block font-semibold text-ink">{member.name}</span>
          <span className="block text-xs text-muted">{member.email}</span>
        </span>
      </span>
    ),
  },
  { key: "role", header: "Role", cell: (member) => <RoleBadge role={member.role} /> },
  {
    key: "permissions",
    header: "Permissions",
    align: "right",
    cell: (member) => (
      <span className="text-muted">{member.permissionCount} of 6</span>
    ),
  },
  {
    key: "lastSignIn",
    header: "Last sign-in",
    cell: (member) => (
      <span className="text-muted">
        {member.lastSignInAt ? (
          <DateText iso={member.lastSignInAt} withTime />
        ) : (
          "Never"
        )}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    cell: (member) =>
      member.status === "active" ? (
        <Badge tone="green">Active</Badge>
      ) : (
        <Badge tone="danger">Inactive</Badge>
      ),
  },
];

/**
 * Given its rows rather than reading them: the page reads the list beside
 * the session check so that neither waits on the other.
 */
export function UserTable({ staff }: { staff: StaffRow[] }) {
  return (
    <Card>
      <DataTable
        caption="Acme staff accounts"
        columns={COLUMNS}
        rows={staff}
        getRowKey={(member) => member.id}
        rowHref={(member) => `/users?user=${member.id}`}
        empty={{ title: "No staff accounts yet." }}
      />
    </Card>
  );
}
