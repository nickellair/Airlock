import { Suspense } from "react";
import { PlusIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { SearchInput } from "@/components/ui/search-input";
import { Toolbar } from "@/components/ui/toolbar";
import { clientQuerySchema, parseQuery } from "@/lib/data";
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
        <ButtonLink href="/clients/new" variant="primary">
          <PlusIcon size={15} />
          Onboard client
        </ButtonLink>
      </Toolbar>

      <Suspense fallback={<TableSkeleton title="" rows={4} />}>
        <Table searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Table({
  searchParams,
}: {
  searchParams: PageProps<"/clients">["searchParams"];
}) {
  const query = parseQuery(clientQuerySchema, await searchParams);
  return <ClientTable query={query} />;
}
