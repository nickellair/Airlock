import { formatDate, formatDateTime } from "@/lib/format";

/**
 * Dates render as a real <time> element so they are machine-readable.
 * The prototype carried pre-formatted strings like "16 Jun 2026", which cannot
 * be sorted, compared or localised.
 */
export function DateText({
  iso,
  withTime = false,
}: {
  iso: string;
  withTime?: boolean;
}) {
  return (
    <time dateTime={iso}>
      {withTime ? formatDateTime(iso) : formatDate(iso)}
    </time>
  );
}
