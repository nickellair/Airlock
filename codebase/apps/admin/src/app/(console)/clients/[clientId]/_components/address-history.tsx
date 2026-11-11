import { DateText } from "@/components/ui/date-text";
import { getAddressHistory } from "@/lib/data";

/**
 * Every version of one address: what it said, who changed it and when.
 *
 * The wiki has always promised this ("every add, edit and remove, with who
 * and when. Old versions are never lost") and the database has always stored
 * it. Nothing read it back until now.
 *
 * Each entry repeats the label and the line rather than describing a diff.
 * An order points at the exact version it was delivered to, so an entry has
 * to be readable on its own; working out what an old order's address said by
 * subtracting later edits from it is not something anyone should have to do.
 *
 * Only the two required fields are shown. Area, contact and phone are in the
 * snapshot and would turn a short list into a wall.
 */
const CHANGE_LABEL = {
  created: "Created",
  updated: "Updated",
  removed: "Removed",
} as const;

export async function AddressHistory({
  clientId,
  addressId,
}: {
  clientId: string;
  addressId: string;
}) {
  const versions = await getAddressHistory(clientId, addressId);

  if (versions.length === 0) {
    return (
      <p className="mt-3 border-t border-border pt-3 text-xs text-muted">
        No history recorded for this address.
      </p>
    );
  }

  return (
    <ol className="mt-3 space-y-2.5 border-t border-border pt-3">
      {versions.map((entry) => (
        <li key={entry.version} className="text-xs">
          <span className="font-semibold text-ink">
            {CHANGE_LABEL[entry.change]}
          </span>
          <span className="text-muted">
            {" "}
            by {entry.changedByName} ·{" "}
            <DateText iso={entry.changedAt} withTime />
          </span>
          <span className="mt-0.5 block text-muted">
            {entry.label} · {entry.line}
          </span>
        </li>
      ))}
    </ol>
  );
}
