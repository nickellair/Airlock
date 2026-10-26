import type { ImportRunSummary } from "@app/contracts";
import { ClockIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { DateText } from "@/components/ui/date-text";
import { Eyebrow } from "@/components/ui/eyebrow";

/**
 * "Each import window lists past imports: file name, who, when and the
 * result."
 *
 * A previewed-but-never-confirmed run is listed too, greyed. It is the only
 * evidence that somebody looked at a file and decided against it, and
 * leaving it out would make an abandoned upload look like it never happened.
 */
export function ImportHistory({ runs }: { runs: ImportRunSummary[] }) {
  // Before the first import the section is absent rather than present and
  // empty. The upload control is directly above it, so an empty state here
  // could only restate the thing the reader is already looking at.
  if (runs.length === 0) return null;

  return (
    <>
      <hr className="border-border" />

      <div className="space-y-2">
        <Eyebrow as="h3">Import history</Eyebrow>

        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border">
          {runs.map((run) => (
            <li
              key={run.id}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5"
            >
              <ClockIcon size={14} className="shrink-0 text-icon-muted" />

              <span className="min-w-0 flex-1 truncate text-[13px] text-ink">
                {run.fileName}
              </span>

              <StatusBadge status={run.status} />

              <span className="w-full text-xs text-muted sm:w-auto">
                {run.by} · <DateText iso={run.at} withTime />
                {run.status === "applied" && (
                  <>
                    {" · "}
                    <span className="font-semibold text-ink">
                      Added {run.added} · Updated {run.updated} · Skipped{" "}
                      {run.skipped}
                    </span>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function StatusBadge({ status }: { status: ImportRunSummary["status"] }) {
  if (status === "applied") return <Badge tone="green">Imported</Badge>;
  if (status === "discarded") return <Badge tone="neutral">Discarded</Badge>;

  return <Badge tone="warn">Not confirmed</Badge>;
}
