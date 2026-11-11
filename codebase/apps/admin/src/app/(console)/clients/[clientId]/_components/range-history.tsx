import type { ApprovedProductEvent, RangeEventField } from "@app/contracts";
import { DateText } from "@/components/ui/date-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Eyebrow } from "@/components/ui/eyebrow";
import { Pagination } from "@/components/ui/pagination";
import { getRangeHistory } from "@/lib/data";
import { formatAed } from "@/lib/format";

/**
 * Every change to a client's range: who, what it was, what it became, when,
 * and from what device.
 *
 * Laid out like the order panel's history, which staff already read: the
 * verb in ink, then who and when in muted text, then the product, then the
 * values. Each entry stands alone. The range row it describes may already be
 * gone, which is the whole reason this exists, so nothing here is looked up;
 * it is all frozen on the entry.
 *
 * Paged, and it says so. One price-sheet import can write hundreds of
 * entries, and the removal from last week, which is the only record of what
 * that product was priced at, has to stay reachable behind them.
 *
 * What is shown of the values depends on the kind of change, because the
 * interesting half differs. A product entering the range has only an after,
 * one leaving it has only a before, and a price change is the pair.
 */
const VERB: Record<ApprovedProductEvent["change"], string> = {
  approved: "Added",
  priced: "Changed",
  removed: "Removed",
  archived: "Removed, product archived",
};

const FIELD: Record<RangeEventField["field"], string> = {
  price: "Price",
  moq: "MOQ",
  packing: "Packing",
  unit: "Unit",
};

function show(field: RangeEventField["field"], value: string | number | null): string {
  if (value === null) return "none";
  return field === "price" ? formatAed(Number(value)) : String(value);
}

function values(event: ApprovedProductEvent): string {
  const parts = event.detail.map((item) => {
    const name = FIELD[item.field];
    if (event.change === "approved") return `${name} ${show(item.field, item.to)}`;
    if (event.change === "priced") {
      return `${name} ${show(item.field, item.from)} → ${show(item.field, item.to)}`;
    }
    return `${name} ${show(item.field, item.from)}`;
  });

  const joined = parts.join(" · ");
  return event.change === "removed" || event.change === "archived"
    ? `was ${joined}`
    : joined;
}

export async function RangeHistory({
  clientId,
  page,
  hrefForPage,
}: {
  clientId: string;
  page: number;
  hrefForPage: (page: number) => string;
}) {
  const history = await getRangeHistory(clientId, page);

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <Eyebrow as="h2">Range history</Eyebrow>
        {history.total > 0 && (
          <p className="text-xs text-muted">
            {history.total} {history.total === 1 ? "change" : "changes"}, newest first
          </p>
        )}
      </div>

      {history.rows.length === 0 ? (
        <EmptyState
          title="No changes recorded yet."
          hint="Every product added, priced or removed from here on is listed here with who did it."
        />
      ) : (
        <>
          <ol className="space-y-2.5">
            {history.rows.map((event) => (
              <li key={event.id} className="text-[13px]">
                <span className="font-semibold text-ink">{VERB[event.change]}</span>
                <span className="text-muted">
                  {" "}
                  by {event.by} · <DateText iso={event.at} withTime />
                  {event.importRunId ? " · via import" : ""}
                  {event.device ? ` · from ${event.device}` : ""}
                </span>
                <span className="mt-0.5 block text-ink">
                  {event.productName}
                  <span className="text-muted"> · {event.productCode}</span>
                </span>
                {event.detail.length > 0 && (
                  <span className="block text-xs text-muted">{values(event)}</span>
                )}
              </li>
            ))}
          </ol>
          <Pagination
            page={history.page}
            pageSize={history.pageSize}
            total={history.total}
            hrefForPage={hrefForPage}
          />
        </>
      )}
    </section>
  );
}
