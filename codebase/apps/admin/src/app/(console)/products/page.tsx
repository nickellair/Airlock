import { Suspense } from "react";
import { PlusIcon } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { SearchInput } from "@/components/ui/search-input";
import { Toolbar } from "@/components/ui/toolbar";
import {
  listCategories,
  listDivisionCounts,
  parseQuery,
  productQuerySchema,
} from "@/lib/data";
import { TableSkeleton } from "../_components/section-skeleton";
import { DivisionTabs } from "./_components/division-tabs";
import { ProductPanel } from "./_components/product-panel";
import { ProductTable } from "./_components/product-table";

/**
 * The catalogue. 223 products, so it is filtered and paginated on the server
 * rather than virtualised in the browser — see the README.
 */
export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <div className="space-y-4">
      <Toolbar className="pb-0">
        <SearchInput label="Search products" placeholder="Name or code…" />
        <ButtonLink href="/products?product=new" variant="primary">
          <PlusIcon size={15} />
          Add product
        </ButtonLink>
      </Toolbar>

      <Suspense fallback={<div className="h-10" />}>
        <Filters searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={<TableSkeleton title="" rows={10} />}>
        <Table searchParams={searchParams} />
      </Suspense>

      <Suspense fallback={null}>
        <Panel searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Params = PageProps<"/products">["searchParams"];

async function Filters({ searchParams }: { searchParams: Params }) {
  const query = parseQuery(productQuerySchema, await searchParams);
  const [divisions, categories] = await Promise.all([
    listDivisionCounts(),
    listCategories(query.division),
  ]);
  const total = divisions.reduce((sum, entry) => sum + entry.count, 0);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <DivisionTabs query={query} divisions={divisions} total={total} />

      <div className="flex items-center gap-2">
        <FilterSelect
          label="Filter by category"
          paramName="category"
          allLabel="All categories"
          options={categories.map((category) => ({
            value: category,
            label: category,
          }))}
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
    </div>
  );
}

async function Table({ searchParams }: { searchParams: Params }) {
  const query = parseQuery(productQuerySchema, await searchParams);
  return <ProductTable query={query} />;
}

async function Panel({ searchParams }: { searchParams: Params }) {
  const params = await searchParams;
  const productId = typeof params.product === "string" ? params.product : "";
  if (productId === "") return null;

  const query = parseQuery(productQuerySchema, params);
  const tab = params.tab === "access" ? "access" : "details";

  return <ProductPanel productId={productId} tab={tab} query={query} />;
}
