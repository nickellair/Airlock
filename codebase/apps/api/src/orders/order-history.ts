import { orderRevisionSchema, type OrderEvent } from "@app/contracts";

/**
 * An order's history, in the contract shape, from its event rows.
 *
 * Shared by OrdersRepository and MeRepository because staff and the customer
 * are shown the same history and it must not be able to differ between them.
 * The one thing neither is shown is `byStaffId`: history carries the frozen
 * display name, which is the whole reason that column exists.
 */

/** Only what this mapping reads, so either repository's row satisfies it. */
interface EventRow {
  at: Date;
  byName: string;
  action: string;
  kind: OrderEvent["kind"];
  detail: unknown;
}

export function toHistory(events: readonly EventRow[]): OrderEvent[] {
  return events.map((event) => {
    /**
     * `detail` is a Json column, so it is unknown until it is parsed, and a
     * row that fails to parse drops its revision rather than failing the whole
     * order. An order that cannot be read at all is a worse outcome than one
     * whose change summary is missing, and the summary is reconstructable from
     * the lines if it ever comes to that.
     */
    const revision =
      event.kind === "revised"
        ? orderRevisionSchema.safeParse(event.detail)
        : null;

    return {
      at: event.at.toISOString(),
      by: event.byName,
      action: event.action,
      kind: event.kind,
      ...(revision?.success ? { revision: revision.data } : {}),
    };
  });
}
