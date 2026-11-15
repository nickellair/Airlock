/**
 * The minimum quantity a client may order of one product.
 *
 * Counted in units, and asked for in three places: when an order is placed,
 * when the cart adds a line, and when the assistant proposes one. It lives
 * here so the three cannot give different answers. A line the chat offers and
 * placement then refuses is the failure this exists to prevent.
 */

/**
 * A client's own minimum wins over the product's, the way their price does.
 * With neither set the minimum is one, because a line of nothing is not a line.
 */
export function minimumQuantity(
  clientMinimum: number | null | undefined,
  productMinimum: number | null | undefined,
): number {
  return clientMinimum ?? productMinimum ?? 1;
}

/** The quantity to hold: what was asked for, or the minimum if that is more. */
export function raiseToMinimum(quantity: number, minimum: number): number {
  return Math.max(quantity, minimum);
}
