import { z } from "zod";
import {
  invoiceNumberSchema,
  shipmentNumberSchema,
  soNumberSchema,
} from "./ids.js";
import { reviseOrderSchema } from "./order-revision.js";

/**
 * The bodies that change an order.
 *
 * Unlike the list queries, these are strict: a malformed filter can be ignored,
 * a malformed order cannot. A bad value here means a bad record.
 *
 * Note what is *absent*. Advancing an order does not carry a target status —
 * the server derives the next step from the current one, so a stale page
 * cannot skip Acknowledged and jump an order to Delivered. And placing an
 * order does not carry prices: those come from the client's approved range,
 * because a price arriving from a device is a price a device can change.
 */
/**
 * The three numbers Acme types, each optional here because which one a step
 * needs is the step's business (see REFERENCE_NUMBERS in order-status.ts).
 * The service requires the one its step asks for and ignores the rest.
 */
const referenceNumberFields = {
  /**
   * Typed when acknowledging. Decision D5 may make this generated rather than
   * typed; it stays in the body either way, because a generator still has to
   * allow a correction.
   */
  soNumber: soNumberSchema.optional(),
  /** Typed when dispatching (27 Nov 2026 D1). */
  shipmentNumber: shipmentNumberSchema.optional(),
  /** Typed when delivering (27 Nov 2026 D2). */
  invoiceNumber: invoiceNumberSchema.optional(),
};

export const advanceOrderSchema = z.object({
  ...referenceNumberFields,
  /**
   * Reductions to apply as part of acknowledging, when Acme cannot fill the
   * order as placed.
   *
   * It rides on the advance rather than having a route of its own, and that is
   * deliberate. Two calls would leave a window in which the customer's app
   * shows an order still waiting for Acme whose contents have quietly changed,
   * which is the exact surprise this exists to prevent. One call, one
   * transaction, one history entry: the customer only ever sees a revised
   * order that is already acknowledged.
   */
  revision: reviseOrderSchema.optional(),
});
export type AdvanceOrderInput = z.infer<typeof advanceOrderSchema>;

/**
 * Correcting reference numbers after the fact, which Acme allows at any time
 * (27 Nov 2026 D3). Any subset, at least one. It never moves the order.
 */
export const setReferenceNumbersSchema = z
  .object(referenceNumberFields)
  .refine((input) => Object.values(input).some(Boolean), {
    message: "Give at least one reference number",
  });
export type SetReferenceNumbersInput = z.infer<typeof setReferenceNumbersSchema>;

export const placeOrderLineSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().positive("Quantity must be at least 1"),
});

/**
 * What a client sends to place an order.
 *
 * There is no `clientId`: that comes from who the request is, never from the
 * body. The customer API will take it from the request scope.
 */
export const placeOrderSchema = z.object({
  addressId: z.string().min(1, "Choose a delivery address"),
  lines: z.array(placeOrderLineSchema).min(1, "Add at least one product"),
});
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
