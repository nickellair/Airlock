import type { z } from "zod";
import {
  invoiceNumberSchema,
  shipmentNumberSchema,
  soNumberSchema,
} from "./ids.js";
import type { OrderStatus } from "./order.js";

/**
 * The order lifecycle: labels, colour tone, and what staff can do next.
 *
 * This lives in the contract rather than in one app because it is shared
 * vocabulary, not UI. The wiki is explicit that the four status names are used
 * "everywhere — customer app, admin panel, emails", and the API has to enforce
 * the same transitions the admin panel offers.
 *
 * Three product decisions land here:
 *   9 Sep D6 (agreed) removed picklist and invoice numbers, so for a while
 *       the two later steps asked for nothing.
 *   27 Nov D1 and D2 (agreed) brought invoice numbers back and added a
 *       shipment number: dispatching asks for a shipment number and
 *       delivering asks for an invoice number. Picklists stay gone. Both
 *       numbers are Acme-internal and never reach the customer app.
 *   8 Nov D5 (agreed) Acme had asked to collapse this to Placed and Delivered
 *       and it was settled the other way: all four stay. Acknowledging is the
 *       step at which Acme decides what it can actually supply, so it is where
 *       a revision lives.
 */

/**
 * The reference numbers Acme types onto an order, one per step after Placed.
 *
 * One table rather than a field name repeated through the form, the Server
 * Action, the API and the panel, which is how the SO number came to be
 * hard-coded in ten places. Each step's `asks` names keys of this table; the
 * form renders one field per key, the action parses each with its schema,
 * and the service requires each before moving the order.
 *
 * The key is also the OrderEvent kind written when the number is corrected,
 * so the two enums must agree (see orderEventKindSchema).
 */
export const REFERENCE_NUMBER_KEYS = [
  "soNumber",
  "shipmentNumber",
  "invoiceNumber",
] as const;
export type ReferenceNumberKey = (typeof REFERENCE_NUMBER_KEYS)[number];

export interface ReferenceNumberField {
  /** As shown beside the value and above the input, e.g. "SO number". */
  label: string;
  placeholder: string;
  hint: string;
  schema: z.ZodString;
  /** Digits only, so a phone keyboard can offer the numeric pad. */
  numeric: boolean;
}

export const REFERENCE_NUMBERS: Record<ReferenceNumberKey, ReferenceNumberField> = {
  soNumber: {
    label: "SO number",
    placeholder: "SO-55021",
    hint: "Acme's sales order number for this order.",
    schema: soNumberSchema,
    numeric: false,
  },
  shipmentNumber: {
    label: "Shipment number",
    placeholder: "1042233",
    hint: "Acme's shipment number, digits only.",
    schema: shipmentNumberSchema,
    numeric: true,
  },
  invoiceNumber: {
    label: "Invoice number",
    placeholder: "2026118804",
    hint: "Acme's invoice number, digits only.",
    schema: invoiceNumberSchema,
    numeric: true,
  },
};

/** The reference numbers an order carries, by key. Absent until typed. */
export type ReferenceNumbers = Partial<Record<ReferenceNumberKey, string>>;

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
  /** Reference numbers staff must supply to advance. Empty means just confirm. */
  asks: readonly ReferenceNumberKey[];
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
    next: { label: "Mark as dispatched", asks: ["shipmentNumber"] },
  },
  {
    id: "dispatched",
    label: "Dispatched",
    tone: "info",
    clientLabel: "Dispatched",
    next: { label: "Mark as delivered", asks: ["invoiceNumber"] },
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
 * The status an order is at once this number has been typed, or null for a
 * number no step asks for. The order panel uses it to show a reference-number
 * row only once the order has reached the step that fills it.
 */
export function statusSetBy(key: ReferenceNumberKey): OrderStatus | null {
  const step = ORDER_STATUS_FLOW.find((candidate) => candidate.next?.asks.includes(key));
  return step ? statusAfter(step.id) : null;
}

/** True when `status` is `other` or comes after it in the flow. */
export function hasReached(status: OrderStatus, other: OrderStatus): boolean {
  const index = (candidate: OrderStatus) =>
    ORDER_STATUS_FLOW.findIndex((step) => step.id === candidate);
  return index(status) >= index(other);
}

/**
 * Statuses that are waiting on Acme to do something — the sidebar badge and the
 * dashboard's "waiting for acknowledgement" card. Derived, so D7 cannot leave
 * a stale literal behind.
 */
export const STATUSES_AWAITING_ACTION: readonly OrderStatus[] =
  ORDER_STATUS_FLOW.filter((step) => step.next !== null).map((step) => step.id);
