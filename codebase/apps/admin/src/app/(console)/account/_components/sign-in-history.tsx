import type { SignInRecord } from "@app/contracts";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { DateText } from "@/components/ui/date-text";

/**
 * "Date and time · method (code / password) · device / browser ·
 * approximate location · IP", as the spec lists them.
 *
 * Failed attempts are shown, not filtered out. A list of only successes
 * cannot answer the question somebody opens this to ask, which is whether
 * anybody else has been trying.
 *
 * Location is often empty: it is whatever the deployment can tell us without
 * calling a lookup service on every sign-in. An empty cell is honest; a
 * guess would not be.
 */
export function SignInHistory({
  records,
  title,
}: {
  records: SignInRecord[];
  title: string;
}) {
  return (
    <Card title={title}>
      <DataTable
        caption={title}
        rows={records}
        getRowKey={(record) => record.id}
        empty={{
          title: "No sign-ins yet.",
          hint: "Every sign-in, successful or not, is listed here.",
        }}
        columns={[
          {
            key: "at",
            header: "When",
            cell: (record) => (
              <span className="whitespace-nowrap text-[13px] text-ink">
                <DateText iso={record.at} withTime />
              </span>
            ),
          },
          {
            key: "method",
            header: "Method",
            cell: (record) => (
              <Badge tone={record.method === "password" ? "violet" : "info"}>
                {record.method === "password" ? "Password" : "Code"}
              </Badge>
            ),
          },
          {
            key: "result",
            header: "Result",
            cell: (record) =>
              record.succeeded ? (
                <Badge tone="green">Signed in</Badge>
              ) : (
                <Badge tone="warn">Failed</Badge>
              ),
          },
          {
            key: "device",
            header: "Device",
            cell: (record) => (
              <span className="text-[13px] text-muted">{record.device}</span>
            ),
          },
          {
            key: "where",
            header: "Where",
            cell: (record) => (
              <span className="whitespace-nowrap font-mono text-[11.5px] text-muted">
                {[record.location, record.ip].filter(Boolean).join(" · ") || "—"}
              </span>
            ),
          },
        ]}
      />
    </Card>
  );
}
