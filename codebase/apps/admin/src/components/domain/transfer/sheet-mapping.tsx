"use client";

import type { SheetAssignment } from "@app/contracts";
import { Badge } from "@/components/ui/badge";
import { Eyebrow } from "@/components/ui/eyebrow";

/**
 * Which client each tab of Acme's price sheet belongs to.
 *
 * The spec: "In the preview, Acme confirms which client each tab belongs to."
 * Confirming rather than trusting is not a formality: a sheet can carry a tab,
 * such as the sample file's HARBOUR LANE CAFE, for a client that was never
 * created, and guessing would write one client's prices onto another.
 *
 * Changing a tab re-runs the preview. That is free: a preview writes nothing.
 */
export function SheetMapping({
  sheets,
  clients,
  value,
  onChange,
  disabled,
}: {
  sheets: SheetAssignment[];
  clients: { code: string; name: string }[];
  /** Tab name to client code; "" means deliberately excluded. */
  value: Record<string, string>;
  onChange: (mapping: Record<string, string>) => void;
  disabled?: boolean;
}) {
  return (
    <section className="rounded-card border border-border bg-card">
      <header className="border-b border-border px-4 py-3">
        <Eyebrow as="h3">Which client is each tab?</Eyebrow>
        <p className="mt-1 text-xs text-muted">
          A tab left unassigned is skipped — its rows are not imported.
        </p>
      </header>

      <ul className="divide-y divide-border">
        {sheets.map((sheet) => {
          const chosen = value[sheet.sheet] ?? sheet.clientCode ?? "";

          return (
            <li
              key={sheet.sheet}
              className="flex flex-wrap items-center gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-ink">
                  {sheet.sheet}
                </p>
                <p className="text-xs text-muted">
                  {sheet.rowCount} row{sheet.rowCount === 1 ? "" : "s"}
                </p>
              </div>

              <MatchBadge matchedBy={sheet.matchedBy} assigned={chosen !== ""} />

              <select
                aria-label={`Client for the ${sheet.sheet} tab`}
                value={chosen}
                disabled={disabled}
                onChange={(event) =>
                  onChange({ ...value, [sheet.sheet]: event.target.value })
                }
                className="rounded-control border border-border bg-card px-2.5 py-1.5 text-xs text-ink"
              >
                <option value="">Skip this tab</option>
                {clients.map((client) => (
                  <option key={client.code} value={client.code}>
                    {client.name} ({client.code})
                  </option>
                ))}
              </select>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MatchBadge({
  matchedBy,
  assigned,
}: {
  matchedBy: SheetAssignment["matchedBy"];
  assigned: boolean;
}) {
  if (!assigned) return <Badge tone="neutral">Skipped</Badge>;
  if (matchedBy === "chosen") return <Badge tone="green">You chose this</Badge>;
  if (matchedBy === "name") return <Badge tone="info">Matched by name</Badge>;

  return <Badge tone="warn">Needs a client</Badge>;
}
