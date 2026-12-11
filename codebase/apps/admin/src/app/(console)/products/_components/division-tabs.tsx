import { ChipLink } from "@/components/ui/chip";
import type { ProductQuery } from "@/lib/data";
import { productsHref } from "./product-urls";

/**
 * Division tabs, with counts.
 *
 * Divisions come from the data, not a hardcoded list, so Acme Pantry's removal on
 * 11 Dec 2026 (its products moved to Acme Gourmet) needed no edit here.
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
