import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Pagination } from "@/components/ui/pagination";
import { listClients, type ClientQuery, type ClientSummary } from "@/lib/data";

const COLUMNS: Column<ClientSummary>[] = [
  // Code leads: it is the identifier Acme quotes, and the one imports match on.
  // It and the name are one unit, so they sit on half the usual gutter —
  // px-5 on both sides of a boundary is 40px, and this boundary gets 20.
  {
    key: "code",
    header: "Code",
    className: "pr-2.5",
    copyLabel: "client code",
    copyText: (client) => client.code,
    cell: (client) => <span className="text-muted">{client.code}</span>,
  },
  {
    key: "client",
    header: "Client",
    className: "pl-2.5",
    cell: (client) => (
      <span className="block">
        <span className="block font-semibold text-ink">{client.name}</span>
        <span className="block text-xs text-muted">{client.email}</span>
      </span>
    ),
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
    header: "Addresses",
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
        linkColumn="client"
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
