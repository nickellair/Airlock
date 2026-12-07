import { ApiError, api } from "@/lib/api/client";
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

/**
 * One product, or null when there is none this person may open.
 *
 * A 403 is a null here as well as a 404. The API refuses the read to anyone
 * without Manage Products, and since 7 Dec 2026 for a product in a division
 * they do not work with; every caller that only needs the product treats
 * "not yours" like "not there". The product panel, which has to say which,
 * uses lookUpProduct instead.
 */
export async function getProduct(productId: string): Promise<ProductRow | null> {
  const found = await lookUpProduct(productId);
  return found.status === "found" ? found.product : null;
}

export type ProductLookup =
  | { status: "found"; product: ProductRow }
  | { status: "missing" }
  /** The API's own sentence, which names the division. */
  | { status: "refused"; message: string };

export async function lookUpProduct(productId: string): Promise<ProductLookup> {
  try {
    return { status: "found", product: await api.get<ProductRow>(`/products/${productId}`) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { status: "missing" };
    if (error instanceof ApiError && error.status === 403) {
      return { status: "refused", message: error.message };
    }
    throw error;
  }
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
