import type { OrderStatus } from "@app/contracts";

/**
 * The order lifecycle: labels, colour tone, and what staff can do next.
 *
 * This is the single place the flow is described. The prototype had no
 * transition rules at all — it let staff set any status at any time and said
 * so on screen — so this module is new behaviour, not a port.
 *
 * Two product decisions land here:
 *   D6 (agreed) moving to Dispatched asks for nothing. The spec still says it
 *       asks for a picklist and invoice number; the decision log removed both
 *       from the product entirely and is newer, so it wins. Do not add them.
 *   D7 (open)  Acme asked to collapse this to Placed and Delivered. If that is
 *       confirmed, delete the two middle steps from this array and nothing
 *       else needs to change.
 */

export type StatusTone = "warn" | "ok" | "info";

export interface NextStep {
  /** The button label in the order panel. */
  label: string;
  /** Fields staff must supply to advance. Empty means just confirm. */
  asks: readonly ("soNumber")[];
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
    tone: "ok",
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
