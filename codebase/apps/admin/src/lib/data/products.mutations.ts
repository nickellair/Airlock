import type { Division, ProductStatus } from "@app/contracts";
import { db } from "./mock/db";

/** Writes against the mock catalogue. See mock/db.ts on persistence. */

export type ProductResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not-found" | "code-taken" };

export interface ProductInput {
  code: string;
  name: string;
  /**
   * Optional because no admin screen collects it yet: the customer app's
   * search needs it, but the wiki's product form never listed it. Defaults to
   * empty so a product created here is still a valid Product.
   */
  brand?: string;
  division: Division;
  category: string;
  packing: string;
  unit: string;
  basePriceFils: number;
  moq?: number;
  status: ProductStatus;
}

export async function updateProduct(
  productId: string,
  input: ProductInput,
): Promise<ProductResult> {
  const product = db.products.find((candidate) => candidate.id === productId);
  if (!product) return { ok: false, reason: "not-found" };

  const codeTaken = db.products.some(
    (candidate) =>
      candidate.id !== productId &&
      candidate.code.toLowerCase() === input.code.toLowerCase(),
  );
  if (codeTaken) return { ok: false, reason: "code-taken" };

  Object.assign(product, input);
  return { ok: true, id: product.id };
}

export async function addProduct(input: ProductInput): Promise<ProductResult> {
  const codeTaken = db.products.some(
    (candidate) => candidate.code.toLowerCase() === input.code.toLowerCase(),
  );
  if (codeTaken) return { ok: false, reason: "code-taken" };

  const id = `P-${input.code}`;
  db.products.push({ brand: "", ...input, id });

  return { ok: true, id };
}

/**
 * Products are switched to inactive rather than deleted.
 *
 * The spec is explicit: past orders keep their own copy of a product, and
 * hiding something from clients is a status change, not a deletion. There is
 * deliberately no delete function here.
 */
export async function setProductStatus(
  productId: string,
  status: ProductStatus,
): Promise<ProductResult> {
  const product = db.products.find((candidate) => candidate.id === productId);
  if (!product) return { ok: false, reason: "not-found" };

  product.status = status;
  return { ok: true, id: product.id };
}
