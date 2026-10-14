import { ChipLink } from "@/components/ui/chip";
import type { ProductQuery } from "@/lib/data";
import { productsHref } from "./product-urls";

/**
 * Division tabs, with counts.
 *
 * Divisions come from the data, not a hardcoded list. Decision D1 proposes
 * dropping Acme Pantry and folding its products into Acme Gourmet; when that lands,
 * the fixtures change and this needs no edit.
 */
export function DivisionTabs({
  query,
  divisions,
  total,
}: {
  query: ProductQuery;
  divisions: readonly { division: string; count: number }[];
  total: number;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ChipLink
        href={productsHref(query, { division: null, page: 1 })}
        active={query.division === undefined}
        count={total}
      >
        All
      </ChipLink>

      {divisions.map((entry) => (
        <ChipLink
          key={entry.division}
          href={productsHref(query, { division: entry.division, page: 1 })}
          active={query.division === entry.division}
          count={entry.count}
        >
          {entry.division}
        </ChipLink>
      ))}
    </div>
  );
}
