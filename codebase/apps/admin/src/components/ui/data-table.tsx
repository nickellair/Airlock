import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { EmptyState } from "./empty-state";
import { Table, Tbody, Td, Th, Thead, Tr } from "./table";

export interface Column<T> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  /** Hide the header visually but keep it for screen readers. */
  srOnlyHeader?: boolean;
  className?: string;
  cell: (row: T) => React.ReactNode;
}

/**
 * The standard table: a column config plus rows. A server component — no
 * client JavaScript is involved in rendering a table.
 *
 * `rowHref` makes the whole row navigable using a stretched link rather than
 * an onClick on <tr>. The prototype had five click handlers on table rows,
 * which cannot be reached by keyboard, middle-clicked or opened in a new tab.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  getRowKey,
  rowHref,
  linkColumn,
  empty,
}: {
  caption: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  getRowKey: (row: T) => string;
  rowHref?: (row: T) => string;
  /**
   * Which column carries the row's link, by key. Defaults to the first.
   *
   * The link's text is the accessible name of the whole row, so this is the
   * column that answers "which row is this?" — not necessarily the leftmost
   * one. A table led by a reference code sets this to the human-readable
   * column, or every row announces itself as a code.
   */
  linkColumn?: string;
  empty: { title: string; hint?: string };
}) {
  if (rows.length === 0) {
    return <EmptyState title={empty.title} hint={empty.hint} />;
  }

  const linkIndex = linkColumn
    ? columns.findIndex((column) => column.key === linkColumn)
    : 0;

  return (
    <Table caption={caption}>
      <Thead>
        <Tr className="hover:bg-table-head">
          {columns.map((column) => (
            <Th key={column.key} align={column.align} className={column.className}>
              <span className={cn(column.srOnlyHeader && "sr-only")}>
                {column.header}
              </span>
            </Th>
          ))}
        </Tr>
      </Thead>
      <Tbody>
        {rows.map((row) => {
          const href = rowHref?.(row);
          return (
            <Tr key={getRowKey(row)} className={href ? "group" : undefined}>
              {columns.map((column, index) => (
                <Td
                  key={column.key}
                  align={column.align}
                  className={column.className}
                >
                  {/* The stretched link's text is the accessible name of the
                      whole row — see linkColumn. */}
                  {href && index === linkIndex ? (
                    <Link
                      href={href}
                      className="after:absolute after:inset-0 after:content-['']"
                    >
                      {column.cell(row)}
                    </Link>
                  ) : (
                    column.cell(row)
                  )}
                </Td>
              ))}
            </Tr>
          );
        })}
      </Tbody>
    </Table>
  );
}
