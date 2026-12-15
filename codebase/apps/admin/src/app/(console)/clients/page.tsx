import { Suspense } from "react";
import { PlusIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { SearchInput } from "@/components/ui/search-input";
import { EmptyState } from "@/components/ui/empty-state";
import { Toolbar } from "@/components/ui/toolbar";
import { can, requireSession } from "@/lib/auth/session";
import { clientQuerySchema, parseQuery } from "@/lib/data";
import { TransferBar, TransferPanel } from "@/components/domain/transfer";
import { TableSkeleton } from "../_components/section-skeleton";
import { ClientTable } from "./_components/client-table";

export default function ClientsPage({ searchParams }: PageProps<"/clients">) {
  return (
    <div>
      <Toolbar>
        <div className="flex items-center gap-2">
          <SearchInput
            label="Search clients"
            placeholder="Name, code or email…"
          />
          <FilterSelect
            label="Filter by status"
            paramName="status"
            allLabel="Any status"
            options={[
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Suspense fallback={<div className="h-10 w-44" />}>
            <Transfer searchParams={searchParams} />
          </Suspense>

          <Suspense fallback={<div className="h-10 w-36" />}>
            <OnboardButton />
          </Suspense>
        </div>
      </Toolbar>

      <Suspense fallback={<TableSkeleton title="" rows={4} />}>
        <Table searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={null}>
        <ImportWindow searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Params = PageProps<"/clients">["searchParams"];

/**
 * Every read here needs Manage Clients, which a default Operations account
 * does not have. Asking anyway put this screen on the error page (15 Dec
 * 2026), so it says what is missing instead, as Products does.
 */
async function mayManageClients(): Promise<boolean> {
  return can(await requireSession(), "manageClients");
}

async function OnboardButton() {
  if (!(await mayManageClients())) return null;

  return (
    <ButtonLink href="/clients/new" variant="primary">
      <PlusIcon size={15} />
      Onboard client
    </ButtonLink>
  );
}

async function Table({ searchParams }: { searchParams: Params }) {
  if (!(await mayManageClients())) {
    return (
      <EmptyState
        title="You do not have access to Clients."
        hint="Clients need the Manage Clients switch. Ask an Administrator if you need it."
      />
    );
  }

  const query = parseQuery(clientQuerySchema, await searchParams);
  return <ClientTable query={query} />;
}

/**
 * Everything about clients can be bulk-loaded from here: the accounts
 * themselves, their branches, their price lists, and Acme's own price sheet
 * with a tab per client. Each is a separate import with its own columns;
 * the menu is what keeps that from being four buttons.
 */
async function Transfer({ searchParams }: { searchParams: Params }) {
  if (!(await mayManageClients())) return null;

  const query = parseQuery(clientQuerySchema, await searchParams);

  return (
    <TransferBar
      kinds={["clients", "addresses", "approvedProducts", "priceSheet"]}
      returnHref={clientsHref(query)}
      alsoExport={[
        { kind: "addresses", label: "Delivery addresses" },
        { kind: "approvedProducts", label: "Approved products" },
      ]}
    />
  );
}

async function ImportWindow({ searchParams }: { searchParams: Params }) {
  if (!(await mayManageClients())) return null;

  const params = await searchParams;
  const query = parseQuery(clientQuerySchema, params);

  return <TransferPanel param={params.import} returnHref={clientsHref(query)} />;
}

/**
 * The clients list has no link helper of its own, because nothing on it
 * opens a panel — a client is a page, not an overlay. The import window is
 * the first thing here that has to come back to a filtered list.
 */
function clientsHref(query: { q?: string; status?: string; page: number }): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);
  if (query.page > 1) params.set("page", String(query.page));

  const search = params.toString();
  return search ? `/clients?${search}` : "/clients";
}
