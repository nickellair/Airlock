import { api, maybe } from "@/lib/api/client";
import type { ProductQuery } from "./queries";
import type { ClientAccessRow, Page, ProductRow } from "./view-models";

export async function listProducts(query: ProductQuery): Promise<Page<ProductRow>> {
  return api.get("/products", {
    q: query.q,
    page: query.page,
    division: query.division,
    category: query.category,
    status: query.status,
    notApprovedFor: query.notApprovedFor,
  });
}

export async function getProduct(productId: string): Promise<ProductRow | null> {
  return maybe(api.get<ProductRow>(`/products/${productId}`));
}

/** Which clients may order a product, and what each pays. */
export async function listClientAccess(
  productId: string,
): Promise<ClientAccessRow[]> {
  return api.get(`/products/${productId}/clients`);
}

/** Division tab counts, in the order the admin renders them. */
export async function listDivisionCounts(): Promise<
  { division: string; count: number }[]
> {
  return api.get("/products/divisions");
}

export async function listCategories(division?: string): Promise<string[]> {
  return api.get("/products/categories", { division });
}

/** See the note on countActiveClients. */
export async function countActiveProducts(): Promise<number> {
  const { total } = await api.get<Page<ProductRow>>("/products", {
    status: "active",
  });
  return total;
}
