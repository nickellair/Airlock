/**
 * The minimum quantity a client may order of one product.
 *
 * Counted in units. Which minimum applies is decided once, in statedMinimum,
 * and everything else asks it: the rows the Shop screen and the admin show,
 * placing an order, the cart, and the assistant's proposals. A line the chat
 * offers and placement then refuses is the failure this exists to prevent.
 */

/**
 * The minimum Acme has set, or undefined when there is none to show.
 *
 * A client's own minimum wins over the product's, the way their price does.
 */
export function statedMinimum(
  clientMinimum: number | null | undefined,
  productMinimum: number | null | undefined,
): number | undefined {
  return clientMinimum ?? productMinimum ?? undefined;
}

/**
 * The smallest quantity a line may hold. With no minimum set it is one,
 * because a line of nothing is not a line.
 */
export function minimumQuantity(
  clientMinimum: number | null | undefined,
  productMinimum: number | null | undefined,
): number {
  return statedMinimum(clientMinimum, productMinimum) ?? 1;
}

export function raiseToMinimum(quantity: number, minimum: number): number {
  return Math.max(quantity, minimum);
}
