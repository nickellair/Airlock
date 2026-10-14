import { Badge } from "@/components/ui/badge";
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
    cell: (product) => <Badge tone="neutral">{product.division}</Badge>,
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
    cell: (product) => (
      <span className="text-muted">{product.clientCount}</span>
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
