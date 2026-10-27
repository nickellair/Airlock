import type {
  CategorySummary,
  DivisionSummary,
  ProductSection,
  ShopProduct,
} from "./view-models";

/**
 * Grouping, counting and filtering for the Shop.
 *
 * Kept out of the screens so they stay layout-only, and so this logic is
 * testable without rendering anything.
 */

/**
 * The divisions the client actually has products in.
 *
 * DERIVED, NOT HARDCODED. divisionSchema stopped being an enum of three on
 * 26 Oct 2026 and is now free text, because "Acme adds one without waiting for a
 * deploy" — the divisions that exist are the distinct values on products. The
 * spec says to show only the divisions a client has products in, which is the
 * same rule. So a division Acme invents tomorrow appears here on its own.
 */
export function divisions(products: ShopProduct[]): DivisionSummary[] {
  const counts = new Map<string, number>();

  for (const p of products) {
    counts.set(p.division, (counts.get(p.division) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Categories with their item counts, biggest first — the tile rail.
 *
 * Ordered by count because the rail scrolls horizontally: the categories a
 * client buys most from should be reachable without scrolling.
 */
export function categories(products: ShopProduct[]): CategorySummary[] {
  const counts = new Map<string, number>();

  for (const p of products) {
    counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** The first product in a category, whose photo becomes the tile artwork. */
export function categoryLead(
  products: ShopProduct[],
  category: string,
): ShopProduct | undefined {
  return products.find((p) => p.category === category);
}

export interface ShopFilter {
  query?: string;
  category?: string;
  division?: string;
}

/**
 * Search matches "name, code or brand" — the spec's three fields, which is
 * why `brand` had to be carried on ShopProduct at all.
 */
export function filterProducts(
  products: ShopProduct[],
  { query = "", category, division }: ShopFilter,
): ShopProduct[] {
  const q = query.trim().toLowerCase();

  return products.filter((p) => {
    if (category && p.category !== category) return false;
    if (division && p.division !== division) return false;
    if (q === "") return true;

    return (
      p.name.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q)
    );
  });
}

/**
 * The product list, grouped into category sections with headings.
 *
 * WHY GROUPED. The spec asks for a "Product list: grouped by category", and
 * the approved prototype renders one flat list instead — which is survivable
 * at a demo's 20 products and not at this client's 259. Miller's Law is the
 * reason to follow the spec here: working memory holds a handful of meaningful
 * chunks, and the remedy is explicit structure — "flat lists of 10+ items are
 * harder to scan than 3 groups of 3-4". Headings and dividers make the chunks
 * visible, so a 259-item range becomes 26 scannable blocks.
 *
 * Collapsed to a single unnamed section when a category is already chosen or a
 * search is running: the heading would then just repeat the filter.
 */
export function sections(
  products: ShopProduct[],
  grouped: boolean,
): ProductSection[] {
  if (!grouped) return [{ category: "", data: products }];

  const byCategory = new Map<string, ShopProduct[]>();

  for (const p of products) {
    const bucket = byCategory.get(p.category);
    if (bucket) bucket.push(p);
    else byCategory.set(p.category, [p]);
  }

  return [...byCategory.entries()]
    .map(([category, data]) => ({ category, data }))
    .sort((a, b) => b.data.length - a.data.length || a.category.localeCompare(b.category));
}
