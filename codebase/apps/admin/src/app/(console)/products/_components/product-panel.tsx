import { Badge } from "@/components/ui/badge";
import { Drawer } from "@/components/ui/overlay";
import { Tabs } from "@/components/ui/tabs";
import {
  lookUpProduct,
  listCategories,
  listDivisionCounts,
  type ProductQuery,
} from "@/lib/data";
import { ClientAccessList } from "./client-access-list";
import { PhotoButton } from "./photo-editor";
import { ProductForm } from "./product-form";
import { productsHref } from "./product-urls";

/**
 * One product: Details and Client access, as two tabs.
 *
 * The active tab is a search param so a link can open straight onto either —
 * the same reason the panel itself lives in the URL.
 */
export async function ProductPanel({
  productId,
  tab,
  query,
}: {
  productId: string;
  tab: "details" | "access";
  query: ProductQuery;
}) {
  const returnHref = productsHref(query);
  const isNew = productId === "new";

  const found = isNew ? null : await lookUpProduct(productId);
  if (found?.status === "missing") {
    return (
      <Drawer title="Product not found" returnHref={returnHref}>
        <p className="text-sm text-muted">
          That product does not exist. It may have been removed.
        </p>
      </Drawer>
    );
  }
  // A link to a product in a division this account does not work with, or
  // opened by someone without Manage Products. The API's sentence says which.
  if (found?.status === "refused") {
    return (
      <Drawer title="No access to this product" returnHref={returnHref}>
        <p className="text-sm text-muted">{found.message}</p>
      </Drawer>
    );
  }
  const product = found?.status === "found" ? found.product : null;

  const [categories, divisionCounts] = await Promise.all([
    listCategories(query.division),
    listDivisionCounts(),
  ]);
  const panelHref = productsHref(query, { product: productId });

  return (
    <Drawer
      title={product?.name ?? "Add product"}
      subtitle={
        product ? (
          <span className="inline-flex items-center gap-2">
            {product.code}
            <Badge tone={product.status === "active" ? "green" : "danger"}>
              {product.status === "active" ? "Active" : "Inactive"}
            </Badge>
          </span>
        ) : (
          "A new product starts out active and visible to nobody until it is approved for a client."
        )
      }
      returnHref={returnHref}
      className="p-0"
    >
      <div className="-mx-5 -my-4">
        {product && (
          <Tabs
            label="Product sections"
            items={[
              {
                href: panelHref,
                label: "Details",
                active: tab === "details",
              },
              {
                href: `${panelHref}&tab=access`,
                label: "Client access",
                count: product.clientCount,
                active: tab === "access",
              },
            ]}
          />
        )}

        <div className="px-5 py-4">
          {tab === "access" && product ? (
            <ClientAccessList productId={product.id} />
          ) : (
            <>
              {/* Shown whether or not there is a photo yet: with none, this
                  is the only way to add one. */}
              {product && (
                <div className="mb-4">
                  <PhotoButton
                    href={`${panelHref}&photo=1`}
                    src={product.imageUrl ?? null}
                    name={product.name}
                  />
                </div>
              )}
              <ProductForm
                productId={product?.id ?? "new"}
                categories={categories}
                divisions={divisionCounts.map((entry) => entry.division)}
                defaults={{
                  code: product?.code ?? "",
                  name: product?.name ?? "",
                  division: product?.division ?? "Acme Gourmet",
                  category: product?.category ?? "",
                  packing: product?.packing ?? "",
                  unit: product?.unit ?? "carton",
                  // The only place fils becomes a decimal on the way out.
                  basePriceAed: product
                    ? (product.basePriceFils / 100).toFixed(2)
                    : "",
                  status: product?.status ?? "active",
                }}
              />
            </>
          )}
        </div>
      </div>
    </Drawer>
  );
}
