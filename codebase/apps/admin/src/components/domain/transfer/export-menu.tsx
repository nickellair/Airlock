"use client";

import { useSearchParams } from "next/navigation";
import type { ExportKind } from "@app/contracts";
import { DownloadIcon } from "@/components/icons";
import { Menu, MenuLink, MenuNote, MenuSection } from "@/components/ui/menu";

/**
 * "Export → Excel or CSV → This view or Everything."
 *
 * "This view" repeats the search and filters by carrying the page's own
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
          This view
        </MenuLink>
        <MenuLink href={href(kind, "xlsx", "all")} download>
          Everything
        </MenuLink>
      </MenuSection>

      <MenuSection label="CSV">
        <MenuLink href={href(kind, "csv", "view")} download>
          This view
        </MenuLink>
        <MenuLink href={href(kind, "csv", "all")} download>
          Everything
        </MenuLink>
      </MenuSection>

      {extra.length > 0 && (
        <MenuSection label="Also available">
          {extra.map((item) => (
            <MenuLink
              key={item.kind}
              href={href(item.kind, "xlsx", "all")}
              hint="Excel, everything"
              download
            >
              {item.label}
            </MenuLink>
          ))}
        </MenuSection>
      )}

      <MenuNote>
        The columns match the import template, so you can edit in Excel and
        import it straight back.
      </MenuNote>
    </Menu>
  );
}
