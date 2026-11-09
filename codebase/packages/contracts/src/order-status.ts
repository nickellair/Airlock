import type { OrderStatus } from "./order.js";

/**
 * The order lifecycle: labels, colour tone, and what staff can do next.
 *
 * This lives in the contract rather than in one app because it is shared
 * vocabulary, not UI. The wiki is explicit that the four status names are used
 * "everywhere — customer app, admin panel, emails", and the API has to enforce
 * the same transitions the admin panel offers.
 *
 * Two product decisions land here:
 *   D6 (agreed) moving to Dispatched asks for nothing. The spec still says it
 *       asks for a picklist and invoice number; the decision log removed both
 *       from the product entirely and is newer, so it wins. Do not add them.
 *   D7 (agreed) Acme asked to collapse this to Placed and Delivered and it was
 *       settled the other way: all four stay. Acknowledging is the step at
 *       which Acme decides what it can actually supply, so it is where a
 *       revision lives, and the two middle steps are no longer provisional.
 */

/**
 * How a status is coloured.
 *
 * Four tones for four statuses. Three could not say what the look-and-feel
 * table says, which gives Acknowledged "Green" and Delivered "Deep green with
 * a tick": both collapsed to `ok`, so the two ends of the journey arrived at
 * the pill looking identical.
 *
 * `done` means the order is closed, not merely going well. The three live
 * tones are soft tints; `done` inverts that, so it reads apart from `ok` by
 * weight rather than by a second shade of green.
 */
export type StatusTone = "warn" | "ok" | "info" | "done";

/** What staff must supply to move an order on. */
export interface NextStep {
  /** The button label in the order panel. */
  label: string;
  /** Fields staff must supply to advance. Empty means just confirm. */
  asks: readonly "soNumber"[];
}

export interface StatusStep {
  id: OrderStatus;
  /** Exact wording from the wiki. Used everywhere, including the client app. */
  label: string;
  tone: StatusTone;
  /** What the client is told while the order sits at this status. */
  clientLabel: string;
  next: NextStep | null;
}

export const ORDER_STATUS_FLOW: readonly StatusStep[] = [
  {
    id: "placed",
    label: "Placed",
    tone: "warn",
    clientLabel: "Placed · waiting for Acme",
    next: { label: "Acknowledge order", asks: ["soNumber"] },
  },
  {
    id: "acknowledged",
    label: "Acknowledged",
    tone: "ok",
    clientLabel: "Acknowledged",
    next: { label: "Mark as dispatched", asks: [] },
  },
  {
    id: "dispatched",
    label: "Dispatched",
    tone: "info",
    clientLabel: "Dispatched",
    next: { label: "Mark as delivered", asks: [] },
  },
  {
    id: "delivered",
    label: "Delivered",
    tone: "done",
    clientLabel: "Delivered",
    next: null,
  },
];

const BY_ID = new Map(ORDER_STATUS_FLOW.map((step) => [step.id, step]));

export function statusStep(status: OrderStatus): StatusStep {
  const step = BY_ID.get(status);
  if (!step) {
    throw new Error(`Unknown order status: ${status}`);
  }
  return step;
}

export function statusLabel(status: OrderStatus): string {
  return statusStep(status).label;
}

export function nextStep(status: OrderStatus): NextStep | null {
  return statusStep(status).next;
}

/** The status an order moves to from here, or null at the end of the flow. */
export function statusAfter(status: OrderStatus): OrderStatus | null {
  const index = ORDER_STATUS_FLOW.findIndex((step) => step.id === status);
  return ORDER_STATUS_FLOW[index + 1]?.id ?? null;
}

/** True once an order can go no further. */
export function isFinalStatus(status: OrderStatus): boolean {
  return statusStep(status).next === null;
}

/**
 * Statuses that are waiting on Acme to do something — the sidebar badge and the
 * dashboard's "waiting for acknowledgement" card. Derived, so D7 cannot leave
 * a stale literal behind.
 */
export const STATUSES_AWAITING_ACTION: readonly OrderStatus[] =
  ORDER_STATUS_FLOW.filter((step) => step.next !== null).map((step) => step.id);
