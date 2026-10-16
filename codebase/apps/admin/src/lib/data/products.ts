import { orderTotals } from "@app/contracts";
import type { Product } from "@app/contracts";
import { db } from "./mock/db";
import { matches, paginate, type ProductQuery } from "./queries";
import type {
  ClientAccessRow,
  Page,
  ProductRow,
} from "./view-models";

/**
 * Reads for the catalogue.
 *
 * Every function here is async and takes a single serializable argument, so
 * replacing the body with a fetch against the real API is a local change.
 * None of them read cookies or headers — session comes from lib/auth.
 */

function toRow(product: Product, clientCount: number): ProductRow {
  return { ...product, clientCount };
}

export async function listProducts(
  query: ProductQuery,
): Promise<Page<ProductRow>> {
  const counts = new Map<string, number>();
  for (const item of db.approved) {
    counts.set(item.productId, (counts.get(item.productId) ?? 0) + 1);
  }

  const filtered = db.products
    .filter((product) => !query.division || product.division === query.division)
    .filter((product) => !query.category || product.category === query.category)
    .filter((product) => !query.status || product.status === query.status)
    .filter((product) => matches(query.q, product.name, product.code))
    .map((product) => toRow(product, counts.get(product.id) ?? 0));

  return paginate(filtered, query.page);
}

export async function getProduct(productId: string): Promise<ProductRow | null> {
  const product = db.products.find((candidate) => candidate.id === productId);
  if (!product) return null;

  const clientCount = db.approved.filter(
    (item) => item.productId === productId,
  ).length;

  return toRow(product, clientCount);
}

/** Which clients may order this product, and what each of them pays. */
export async function listClientAccess(
  productId: string,
): Promise<ClientAccessRow[]> {
  return db.approved
    .filter((item) => item.productId === productId)
    .flatMap((item) => {
      const client = db.clients.find(
        (candidate) => candidate.id === item.clientId,
      );
      if (!client) return [];

      return [
        {
          clientId: client.id,
          clientName: client.name,
          clientCode: client.code,
          clientPriceFils: item.clientPriceFils,
        },
      ];
    })
    .sort((a, b) => a.clientName.localeCompare(b.clientName));
}

/** Division tab counts, and the categories within a division. */
export async function listDivisionCounts(): Promise<
  { division: string; count: number }[]
> {
  const counts = new Map<string, number>();
  for (const product of db.products) {
    counts.set(product.division, (counts.get(product.division) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([division, count]) => ({ division, count }))
    .sort((a, b) => a.division.localeCompare(b.division));
}

export async function listCategories(division?: string): Promise<string[]> {
  const categories = db.products
    .filter((product) => !division || product.division === division)
    .map((product) => product.category);

  return [...new Set(categories)].sort();
}

export async function countActiveProducts(): Promise<number> {
  return db.products.filter((product) => product.status === "active").length;
}

/** Used by the dashboard's catalogue snapshot. */
export async function catalogueSnapshot(): Promise<
  { division: string; total: number; active: number }[]
> {
  const byDivision = new Map<string, { total: number; active: number }>();

  for (const product of db.products) {
    const entry = byDivision.get(product.division) ?? { total: 0, active: 0 };
    entry.total += 1;
    if (product.status === "active") entry.active += 1;
    byDivision.set(product.division, entry);
  }

  return [...byDivision.entries()]
    .map(([division, entry]) => ({ division, ...entry }))
    .sort((a, b) => a.division.localeCompare(b.division));
}

/** Exported for the order view models, which need line totals. */
export { orderTotals };
