import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { CopyButton } from "./copy-button";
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
  /**
   * The plain text a copy control in this cell puts on the clipboard. Return
   * an empty string to render no control, which is what an order with no SO
   * number yet does.
   *
   * A separate accessor rather than something read back out of `cell`,
   * because `cell` returns a ReactNode and several cells render two facts at
   * once: the orders table shows a client's name over their code, and only
   * the code is worth copying.
   */
  copyText?: (row: T) => string;
  /**
   * Names the value in "Copy ...". Defaults to the header, which is right for
   * "Reference" and wrong for a "Client" column that copies a code.
   *
   * A function where the rows differ in what they copy: an address copies
   * its code when it has one and its label when it does not, and the control
   * has to say which.
   */
  copyLabel?: string | ((row: T) => string);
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
            <Tr key={getRowKey(row)} className="group">
              {columns.map((column, index) => {
                // The stretched link's text is the accessible name of the
                // whole row. See linkColumn.
                const content =
                  href && index === linkIndex ? (
                    <Link
                      href={href}
                      className="after:absolute after:inset-0 after:content-['']"
                    >
                      {column.cell(row)}
                    </Link>
                  ) : (
                    column.cell(row)
                  );
                const copyText = column.copyText?.(row);
                const copyLabel =
                  typeof column.copyLabel === "function"
                    ? column.copyLabel(row)
                    : (column.copyLabel ?? column.header);

                return (
                  <Td
                    key={column.key}
                    align={column.align}
                    className={column.className}
                  >
                    {copyText ? (
                      // The control sits beside the cell rather than inside
                      // it, because the cell may be the one wrapped in the
                      // row's link and a button cannot live inside an anchor.
                      //
                      // Top-aligned, not centred. Several cells stack two
                      // facts, a name over a code, and centring put the icon
                      // in the gap between them, beside neither. It belongs
                      // against the first line, which is the one it copies
                      // from. The pixel lifts the icon's optical centre onto
                      // that line: the button is a little taller than a line
                      // of text, because a comfortable target has to be.
                      <span className="inline-flex max-w-full items-start gap-1.5">
                        <span className="min-w-0">{content}</span>
                        <CopyButton
                          value={copyText}
                          label={copyLabel}
                          className="-mt-px"
                        />
                      </span>
                    ) : (
                      content
                    )}
                  </Td>
                );
              })}
            </Tr>
          );
        })}
      </Tbody>
    </Table>
  );
}
