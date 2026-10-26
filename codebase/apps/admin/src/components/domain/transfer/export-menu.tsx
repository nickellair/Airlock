"use client";

import { useSearchParams } from "next/navigation";
import type { ExportKind } from "@app/contracts";
import { DownloadIcon } from "@/components/icons";
import { Menu, MenuLink, MenuSection } from "@/components/ui/menu";

/**
 * "Export → Excel or CSV → the filtered rows or all of them."
 *
 * "Filtered rows" repeats the search and filters by carrying the page's own
 * query string. That is read from the URL rather than passed in, so a
 * filter a caller forgot to hand over cannot quietly widen the export into
 * something broader than what is on screen.
 */
export function ExportMenu({
  kind,
  extra = [],
}: {
  kind: ExportKind;
  /** Further exports this screen offers, e.g. the order book's item rows. */
  extra?: { kind: ExportKind; label: string }[];
}) {
  const searchParams = useSearchParams();

  /** Screen state that is about the page, not about what the rows are. */
  const NOT_A_FILTER = ["page", "order", "product", "client", "import", "tab"];

  function href(
    target: ExportKind,
    format: "xlsx" | "csv",
    scope: "view" | "all",
  ): string {
    const params = new URLSearchParams(scope === "view" ? searchParams : undefined);
    for (const key of NOT_A_FILTER) params.delete(key);
    params.set("format", format);
    params.set("scope", scope);

    return `/downloads/exports/${target}?${params.toString()}`;
  }

  return (
    <Menu label="Export" icon={<DownloadIcon size={15} />}>
      <MenuSection label="Excel (.xlsx)">
        <MenuLink href={href(kind, "xlsx", "view")} download>
          Filtered rows
        </MenuLink>
        <MenuLink href={href(kind, "xlsx", "all")} download>
          All rows
        </MenuLink>
      </MenuSection>

      <MenuSection label="CSV">
        <MenuLink href={href(kind, "csv", "view")} download>
          Filtered rows
        </MenuLink>
        <MenuLink href={href(kind, "csv", "all")} download>
          All rows
        </MenuLink>
      </MenuSection>

      {extra.length > 0 && (
        <MenuSection label="Related data (Excel)">
          {extra.map((item) => (
            <MenuLink
              key={item.kind}
              href={href(item.kind, "xlsx", "all")}
              download
            >
              {item.label}
            </MenuLink>
          ))}
        </MenuSection>
      )}
    </Menu>
  );
}
