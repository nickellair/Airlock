import type { Division, ProductStatus } from "@app/contracts";
import { api } from "@/lib/api/client";
import { asResult } from "@/lib/api/result";

/** Catalogue writes. There is no delete: a product is hidden or archived. */
export type ProductResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not-found" | "code-taken" };

export interface ProductInput {
  code: string;
  name: string;
  brand?: string;
  division: Division;
  category: string;
  packing: string;
  unit: string;
  basePriceFils: number;
  moq?: number;
  status: ProductStatus;
}

/**
 * The form saves details and status together, so both go in one body and one
 * request: a half-saved product is worse than a slightly wider endpoint.
 */
function body(input: ProductInput) {
  return {
    code: input.code,
    name: input.name,
    brand: input.brand ?? "",
    division: input.division,
    category: input.category,
    packing: input.packing,
    unit: input.unit,
    basePriceFils: input.basePriceFils,
    status: input.status,
    ...(input.moq === undefined ? {} : { moq: input.moq }),
  };
}

export async function addProduct(input: ProductInput): Promise<ProductResult> {
  return asResult(api.post<{ id: string }>("/products", body(input)), {
    409: "code-taken",
  });
}

export async function updateProduct(
  productId: string,
  input: ProductInput,
): Promise<ProductResult> {
  return asResult(
    api.patch<{ id: string }>(`/products/${productId}`, body(input)),
    { 404: "not-found", 409: "code-taken" },
    productId,
  );
}

export async function setProductStatus(
  productId: string,
  status: ProductStatus,
): Promise<ProductResult> {
  return asResult(
    api.patch<{ id: string }>(`/products/${productId}/status`, { status }),
    { 404: "not-found" },
    productId,
  );
}
