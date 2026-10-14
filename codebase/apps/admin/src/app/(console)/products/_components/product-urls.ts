import type { ProductQuery } from "@/lib/data";

/** Carries the catalogue's filters forward across links. See order-urls. */
export function productsHref(
  query: ProductQuery,
  overrides: { page?: number; product?: string; division?: string | null } = {},
): string {
  const params = new URLSearchParams();

  const division =
    overrides.division === null
      ? undefined
      : (overrides.division ?? query.division);
  if (division) params.set("division", division);
  if (query.category) params.set("category", query.category);
  if (query.status) params.set("status", query.status);
  if (query.q) params.set("q", query.q);

  const page = overrides.page ?? query.page;
  if (page > 1) params.set("page", String(page));

  if (overrides.product) params.set("product", overrides.product);

  const search = params.toString();
  return search ? `/products?${search}` : "/products";
}
