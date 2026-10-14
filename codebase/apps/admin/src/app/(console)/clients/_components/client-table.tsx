import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { listClients, type ClientQuery, type ClientSummary } from "@/lib/data";

const COLUMNS: Column<ClientSummary>[] = [
  {
    key: "client",
    header: "Client",
    cell: (client) => (
      <span className="flex items-center gap-2.5">
        <Avatar name={client.name} size="sm" />
        <span>
          <span className="block font-semibold text-ink">{client.name}</span>
          <span className="block text-xs text-muted">{client.email}</span>
        </span>
      </span>
    ),
  },
  {
    key: "code",
    header: "Code",
    cell: (client) => <span className="text-muted">{client.code}</span>,
  },
  {
    key: "contact",
    header: "Contact",
    cell: (client) => (
      <span className="text-muted">{client.contactName || "—"}</span>
    ),
  },
  {
    key: "approved",
    header: "Approved products",
    align: "right",
    cell: (client) => client.approvedCount,
  },
  {
    key: "addresses",
    header: "Branches",
    align: "right",
    cell: (client) => client.addressCount,
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    cell: (client) =>
      client.status === "active" ? (
        <Badge tone="green">Active</Badge>
      ) : (
        <Badge tone="danger">Inactive</Badge>
      ),
  },
];

function clientsHref(query: ClientQuery, page: number) {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `/clients?${search}` : "/clients";
}

export async function ClientTable({ query }: { query: ClientQuery }) {
  const { rows, total, page, pageSize } = await listClients(query);

  return (
    <Card>
      <DataTable
        caption="Acme's business clients"
        columns={COLUMNS}
        rows={rows}
        getRowKey={(client) => client.id}
        rowHref={(client) => `/clients/${client.id}`}
        empty={{
          title: "No clients match these filters.",
          hint: "Clients are created here — nobody can sign themselves up.",
        }}
      />
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        hrefForPage={(next) => clientsHref(query, next)}
      />
    </Card>
  );
}
