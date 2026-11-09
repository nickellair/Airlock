import { z } from "zod";
import { soNumberSchema } from "./ids.js";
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
export const advanceOrderSchema = z.object({
  /**
   * Required only when the next step asks for it — acknowledging does.
   * Decision D5 may make this generated rather than typed; it stays in the
   * body either way, because a generator still has to allow a correction.
   */
  soNumber: soNumberSchema.optional(),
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

/** Correcting an SO number after the fact, which the spec allows at any time. */
export const setSoNumberSchema = z.object({
  soNumber: soNumberSchema,
});
export type SetSoNumberInput = z.infer<typeof setSoNumberSchema>;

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
