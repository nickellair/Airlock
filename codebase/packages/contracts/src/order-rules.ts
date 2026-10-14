import type { OrderTotals } from "./money.js";

/**
 * Rules about whether an order may be placed at all.
 *
 * Decision D4 introduces a Minimum Order Value: "the client can't place an
 * order until the cart reaches it", with the cart showing "Add AED 45 more to
 * place your order".
 *
 * Two parts of D4 are still unresolved, so neither is baked into the database:
 *   - one amount for everyone, or per client? A per-client override later is a
 *     nullable column on Client with no backfill; nothing here changes.
 *   - measured before or after VAT? That is the one word marked below.
 */

/** AED 300, the figure Acme gave as an example. Fils, like all money. */
export const MOV_FILS = 30_000;

/**
 * Whether a cart has reached the minimum order value.
 *
 * Measured on the subtotal, i.e. **before** VAT. This is the single line to
 * change if Acme confirms otherwise — swap `subtotalFils` for `totalFils`.
 */
export function meetsMinimumOrderValue(
  totals: OrderTotals,
  minimumFils: number = MOV_FILS,
): boolean {
  return totals.subtotalFils >= minimumFils;
}

/** How much more is needed, in fils. Zero once the minimum is met. */
export function shortfallToMinimumFils(
  totals: OrderTotals,
  minimumFils: number = MOV_FILS,
): number {
  return Math.max(0, minimumFils - totals.subtotalFils);
}
