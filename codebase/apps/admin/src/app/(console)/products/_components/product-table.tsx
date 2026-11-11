import { UsersIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { DivisionBadge } from "@/components/domain/products/division-badge";
import { Card } from "@/components/ui/card";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Money } from "@/components/ui/money";
import { Pagination } from "@/components/ui/pagination";
import { Thumb } from "@/components/ui/thumb";
import { listProducts, type ProductQuery, type ProductRow } from "@/lib/data";
import { productsHref } from "./product-urls";

const COLUMNS: Column<ProductRow>[] = [
  {
    key: "product",
    header: "Product",
    // The cell shows a photo, a name and a code; only the code is copyable,
    // which is what the label has to say out loud.
    copyLabel: "product code",
    copyText: (product) => product.code,
    cell: (product) => (
      <span className="flex items-center gap-3">
        <Thumb src={product.imageUrl} name={product.name} size={36} />
        <span>
          <span className="block font-semibold leading-snug text-ink">
            {product.name}
          </span>
          <span className="block text-xs text-muted">{product.code}</span>
        </span>
      </span>
    ),
  },
  {
    key: "division",
    header: "Division",
    cell: (product) => <DivisionBadge division={product.division} />,
  },
  {
    key: "category",
    header: "Category",
    cell: (product) => <span className="text-muted">{product.category}</span>,
  },
  {
    key: "packing",
    header: "Packing",
    cell: (product) => (
      <span className="text-muted">
        {product.packing || "—"} · {product.unit}
      </span>
    ),
  },
  {
    key: "price",
    header: "Base price",
    align: "right",
    cell: (product) => (
      <Money fils={product.basePriceFils} className="font-semibold" />
    ),
  },
  {
    key: "clients",
    header: "Clients",
    align: "right",
    cell: (product) =>
      product.clientCount > 0 ? (
        <Badge tone="green" size="md" className="gap-1.5">
          <UsersIcon size={13} />
          {product.clientCount}
          <span className="sr-only"> clients can order this</span>
        </Badge>
      ) : (
        <span className="text-muted">—</span>
      ),
  },
  {
    key: "status",
    header: "Status",
    align: "right",
    cell: (product) =>
      product.status === "active" ? (
        <Badge tone="green">Active</Badge>
      ) : (
        <Badge tone="danger">Inactive</Badge>
      ),
  },
];

export async function ProductTable({ query }: { query: ProductQuery }) {
  const { rows, total, page, pageSize } = await listProducts(query);

  return (
    <Card>
      <DataTable
        caption="The product catalogue"
        columns={COLUMNS}
        rows={rows}
        getRowKey={(product) => product.id}
        rowHref={(product) => productsHref(query, { product: product.id })}
        empty={{
          title: "No products match these filters.",
          hint: "Try another division, or clear the search.",
        }}
      />
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        hrefForPage={(next) => productsHref(query, { page: next })}
      />
    </Card>
  );
}
