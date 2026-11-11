import type { RangeChange, RangeEventField } from "@app/contracts";
import { actor, type StaffContext } from "../common/staff/staff-context.js";
import type { PrismaService } from "../prisma/prisma.service.js";
import type { Tx } from "../prisma/tx.js";

/**
 * The one way an ApprovedProductEvent gets written.
 *
 * Three services change a client's range: the clients service on screen,
 * the catalogue service when it archives a product out of every range, and
 * the approved-products importer. All three go through here, so the actor,
 * the session and the device are frozen the same way every time and a row
 * cannot be written without them.
 */
type Writer = PrismaService | Tx;

export interface RangeValues {
  clientPriceFils: number;
  moq: number | null;
  packing: string | null;
  unit: string | null;
}

export interface RangeEventInput {
  clientId: string;
  product: { id: string | null; code: string; name: string };
  change: RangeChange;
  detail: RangeEventField[];
  importRunId?: string;
}

export async function appendRangeEvents(
  db: Writer,
  staff: StaffContext,
  events: readonly RangeEventInput[],
): Promise<void> {
  if (events.length === 0) return;

  await db.approvedProductEvent.createMany({
    data: events.map((event) => ({
      clientId: event.clientId,
      productId: event.product.id,
      productCode: event.product.code,
      productName: event.product.name,
      change: event.change,
      // Stored verbatim, like OrderEvent.detail: what was written is what
      // reads back, never a recomputation.
      detail: event.detail as never,
      ...actor(staff),
      importRunId: event.importRunId ?? null,
    })),
  });
}

/**
 * The fields that differ between two states of a range row, as an entry's
 * detail. Either side may be null: a product entering the range has no
 * before, one leaving it has no after. An empty result means nothing changed,
 * and the caller should write no entry, so the history lists decisions rather
 * than clicks.
 */
export function rangeDiff(
  from: RangeValues | null,
  to: RangeValues | null,
): RangeEventField[] {
  const pairs: [RangeEventField["field"], keyof RangeValues][] = [
    ["price", "clientPriceFils"],
    ["moq", "moq"],
    ["packing", "packing"],
    ["unit", "unit"],
  ];

  const fields: RangeEventField[] = [];
  for (const [field, key] of pairs) {
    const before = from ? (from[key] ?? null) : null;
    const after = to ? (to[key] ?? null) : null;
    if (before !== after) fields.push({ field, from: before, to: after });
  }

  return fields;
}
