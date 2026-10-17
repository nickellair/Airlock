"use client";

import { useState } from "react";
import type { ImportCounts, ImportRowPreview } from "@app/contracts";
import { AlertIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils/cn";
import { CountStrip, VerdictBadge } from "./verdict";

/**
 * What the import will do, row by row, before anything is saved.
 *
 * Rows are not paginated. A thousand-row file is a realistic upload and the
 * counts above are what Acme actually reads — but scrolling past a thousand
 * rows to find the orange ones is not a flow, so the counts double as
 * filters and the window opens on "Needs attention" whenever there is one.
 * That is the group with work in it.
 */
export function PreviewTable({
  rows,
  counts,
  multiSheet,
}: {
  rows: ImportRowPreview[];
  counts: ImportCounts;
  /** Show which tab each row came from: only Acme's price sheet has tabs. */
  multiSheet: boolean;
}) {
  const [group, setGroup] = useState<keyof ImportCounts | "all">(
    counts.needsAttention > 0 ? "needsAttention" : "all",
  );

  const shown = group === "all" ? rows : rows.filter((row) => row.verdict === group);

  return (
    <div className="space-y-3">
      <CountStrip counts={counts} selected={group} onSelect={setGroup} />

      <div className="overflow-hidden rounded-card border border-border">
        {shown.length === 0 ? (
          <EmptyState
            title="Nothing in this group"
            hint="Pick another group above to see the rest of the file."
          />
        ) : (
          <ul className="divide-y divide-border">
            {shown.slice(0, ROW_LIMIT).map((row) => (
              <PreviewRow
                key={`${row.sheet}:${row.row}`}
                row={row}
                multiSheet={multiSheet}
              />
            ))}
          </ul>
        )}

        {shown.length > ROW_LIMIT && (
          <p className="border-t border-border bg-sunken px-4 py-2.5 text-xs text-muted">
            Showing the first {ROW_LIMIT} of {shown.length} rows. The counts
            above cover the whole file, and so does the import.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Enough to scan, few enough to render instantly.
 *
 * The counts, not this list, are what the decision is made on — the list is
 * for spotting the shape of a mistake, and a mistake that is not in the
 * first few hundred rows is not one you find by scrolling either.
 */
const ROW_LIMIT = 300;

function PreviewRow({
  row,
  multiSheet,
}: {
  row: ImportRowPreview;
  multiSheet: boolean;
}) {
  return (
    <li
      className={cn(
        "px-4 py-3",
        row.verdict === "needsAttention" && "bg-tint-warn/40",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-[11px] tabular-nums text-muted">
          {multiSheet ? `${row.sheet} · ` : ""}
          {row.row}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
          {row.label}
        </span>
        <VerdictBadge verdict={row.verdict} />
      </div>

      {row.reason && (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs text-warn">
          <AlertIcon size={13} className="mt-px shrink-0" />
          {row.reason}
        </p>
      )}

      {row.warning && (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-warn">
          <AlertIcon size={13} className="mt-px shrink-0" />
          {row.warning}
        </p>
      )}

      {row.changes.length > 0 && (
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
          {row.changes.map((change) => (
            <div key={change.field} className="flex items-baseline gap-1.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                {change.field}
              </dt>
              <dd className="flex items-baseline gap-1.5 text-xs">
                <span className="text-muted line-through">
                  {change.from || "—"}
                </span>
                <span aria-hidden className="text-muted">
                  →
                </span>
                <span className="sr-only">changes to</span>
                <span className="rounded bg-tint-info px-1.5 py-0.5 font-semibold text-info">
                  {change.to || "—"}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  );
}
