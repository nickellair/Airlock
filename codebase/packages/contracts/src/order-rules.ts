import type { OrderTotals } from "./money.js";

/**
 * Rules about whether an order may be placed at all.
 *
 * Decision D4 introduces a Minimum Order Value: "the client can't place an
 * order until the cart reaches it", with the cart showing "Add AED 45 more to
 * place your order".
 *
 * Both open parts of D4 were settled on 13 Nov 2026 (see
 * wiki/decision-log/2026-11-13-assistant-scope.md):
 *   - one amount for every client. There is no per-client override.
 *   - measured before VAT, on the subtotal.
 *
 * The Acme Assistant builds orders under these same functions, so that the chat
 * and the Cart screen can never disagree about whether an order may be placed.
 */

/** AED 300, the same for every client. Fils, like all money. */
export const MOV_FILS = 30_000;

/**
 * Whether a cart has reached the minimum order value.
 *
 * Measured on the subtotal, i.e. **before** VAT. Settled, not provisional.
 */
export function meetsMinimumOrderValue(totals: OrderTotals): boolean {
  return totals.subtotalFils >= MOV_FILS;
}

/** How much more is needed, in fils. Zero once the minimum is met. */
export function shortfallToMinimumFils(totals: OrderTotals): number {
  return Math.max(0, MOV_FILS - totals.subtotalFils);
}
