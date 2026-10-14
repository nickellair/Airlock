import { statusAfter, statusStep } from "@/lib/domain/order-status";
import { db } from "./mock/db";

/**
 * Writes against the mock store.
 *
 * These are the functions the Server Actions call. When the real API arrives
 * each body becomes a fetch, and the actions above them do not change.
 *
 * Remember the mock store is process-local and resets on restart — see
 * mock/db.ts.
 */

export type AdvanceResult =
  | { ok: true }
  | { ok: false; reason: "not-found" | "already-final" | "so-number-required" };

/**
 * Move an order to the next status in the flow.
 *
 * The status is derived, never supplied by the caller: the UI offers exactly
 * one next step and the server recomputes it, so a stale page cannot skip
 * Acknowledged and jump an order straight to Delivered. The prototype allowed
 * any status at any time and said so on screen; this does not.
 */
export async function advanceOrder(
  reference: string,
  input: { soNumber?: string; by: string },
): Promise<AdvanceResult> {
  const order = db.orders.find((candidate) => candidate.reference === reference);
  if (!order) return { ok: false, reason: "not-found" };

  const step = statusStep(order.status);
  const next = statusAfter(order.status);
  if (!step.next || !next) return { ok: false, reason: "already-final" };

  if (step.next.asks.includes("soNumber") && !input.soNumber) {
    return { ok: false, reason: "so-number-required" };
  }

  order.status = next;
  if (input.soNumber) {
    order.soNumber = input.soNumber;
  }
  order.history = [
    ...order.history,
    {
      action: statusStep(next).label,
      by: input.by,
      at: new Date().toISOString(),
    },
  ];

  return { ok: true };
}

/** Correct an SO number after the fact; the spec allows this at any time. */
export async function setOrderSoNumber(
  reference: string,
  soNumber: string,
  by: string,
): Promise<AdvanceResult> {
  const order = db.orders.find((candidate) => candidate.reference === reference);
  if (!order) return { ok: false, reason: "not-found" };

  order.soNumber = soNumber;
  order.history = [
    ...order.history,
    { action: `SO number set to ${soNumber}`, by, at: new Date().toISOString() },
  ];

  return { ok: true };
}
