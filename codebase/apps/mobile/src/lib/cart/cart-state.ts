import { minimumQuantity } from "@app/contracts";
import type { CartLine, ShopProduct } from "@/lib/data";

/**
 * The cart, as a pure reducer.
 *
 * Kept free of React and of anything native so it can be unit tested, which
 * matters more here than almost anywhere else in the app: every quantity rule
 * lives in this file, and a wrong one is a client ordering something Acme will
 * refuse. The React binding is in ./cart-context.tsx.
 *
 * The cart is CLIENT SIDE ONLY. There is no Cart table and no cart endpoint;
 * placing an order is a single POST of the whole basket. Decided 1 Nov 2026.
 */

export type CartAction =
  | { type: "add"; product: ShopProduct }
  | { type: "increase"; productId: string }
  | { type: "decrease"; productId: string }
  | { type: "remove"; productId: string }
  | { type: "clear" }
  | { type: "merge"; lines: readonly ProposedLine[] };

/** A line the Acme Assistant proposes: the quantity the line should end at. */
export interface ProposedLine {
  product: ShopProduct;
  quantity: number;
}

/**
 * The smallest quantity a line may hold.
 *
 * A product's `moq` is the minimum Acme will supply, shown on the row as
 * "Min 5". Placing an order enforces the same minimum on the server, and both
 * ask the one shared function, so the cart cannot hold a line that placing
 * the order would refuse. Absent `moq`, the floor is one, because a line of
 * zero is a removed line.
 *
 * The row's `moq` already has the client's own minimum folded in, which is
 * why there is nothing to pass for the product's.
 */
export function minimumFor(product: Pick<ShopProduct, "moq">): number {
  return minimumQuantity(product.moq, undefined);
}

/** The quantity of one product, or zero when it is not in the cart. */
export function quantityOf(lines: CartLine[], productId: string): number {
  return lines.find((l) => l.product.productId === productId)?.quantity ?? 0;
}

/** Total units across every line, which is what the tab badge counts. */
export function itemCountOf(lines: CartLine[]): number {
  return lines.reduce((n, l) => n + l.quantity, 0);
}

function changeBy(lines: CartLine[], productId: string, by: number): CartLine[] {
  return lines.map((line) =>
    line.product.productId === productId
      ? { ...line, quantity: line.quantity + by }
      : line,
  );
}

function without(lines: CartLine[], productId: string): CartLine[] {
  return lines.filter((line) => line.product.productId !== productId);
}

/**
 * Takes in a cart proposal from the Acme Assistant.
 *
 * The assistant may add to a cart and never take away (decision D11 of the
 * assistant scope entry), so this is the one rule that matters here: a line
 * only ever goes up. A proposed line already in the cart ends at the larger
 * of the two quantities; one that is not is appended, at no less than its
 * minimum. A line the proposal does not mention is left exactly as it was,
 * and nothing is removed.
 *
 * The product row is replaced with the proposal's even when the quantity
 * stays, because the proposal was priced by the server just now and the
 * cart's copy may be older.
 *
 * One pass over the cart. A line that ends exactly as it was keeps its
 * object, and a proposal that changes nothing returns the cart it was given,
 * so the cart's subscribers do not re-render for nothing.
 */
export function mergeProposal(
  lines: CartLine[],
  proposed: readonly ProposedLine[],
): CartLine[] {
  // Keyed by product. Should a product appear twice, the larger quantity and
  // the later row win, as taking the lines in one at a time would.
  const pending = new Map<string, ProposedLine>();
  for (const line of proposed) {
    const earlier = pending.get(line.product.productId);
    pending.set(line.product.productId, {
      product: line.product,
      quantity: Math.max(earlier?.quantity ?? 0, line.quantity),
    });
  }
  if (pending.size === 0) return lines;

  let changed = false;
  const next = lines.map((line) => {
    const proposal = pending.get(line.product.productId);
    if (!proposal) return line;
    pending.delete(line.product.productId);

    const quantity = Math.max(line.quantity, proposal.quantity);
    if (quantity === line.quantity && proposal.product === line.product) return line;

    changed = true;
    return { product: proposal.product, quantity };
  });

  const added = [...pending.values()].map((proposal) => ({
    product: proposal.product,
    quantity: Math.max(proposal.quantity, minimumFor(proposal.product)),
  }));

  return changed || added.length > 0 ? [...next, ...added] : lines;
}

export function cartReducer(lines: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case "add": {
      const present = lines.some(
        (l) => l.product.productId === action.product.productId,
      );

      // + ADD is only rendered while the quantity is zero, so reaching this
      // with a line already present means a second tap landed before the row
      // swapped to a stepper. Treat it as an increase; resetting to the
      // minimum would quietly discard quantity the client had chosen.
      if (present) return changeBy(lines, action.product.productId, 1);

      // A new line starts at the minimum, not at one. Offering "Min 5" and
      // then adding a single unit contradicts the row itself.
      return [
        ...lines,
        { product: action.product, quantity: minimumFor(action.product) },
      ];
    }

    case "increase":
      return changeBy(lines, action.productId, 1);

    case "decrease": {
      const line = lines.find((l) => l.product.productId === action.productId);
      if (!line) return lines;

      // There is no valid quantity below the minimum, so the line goes rather
      // than resting on a number Acme would reject. The client can add it again
      // from the product list, which is why no confirmation is asked for.
      return line.quantity - 1 < minimumFor(line.product)
        ? without(lines, action.productId)
        : changeBy(lines, action.productId, -1);
    }

    case "remove":
      return without(lines, action.productId);

    case "clear":
      return [];

    case "merge":
      return mergeProposal(lines, action.lines);
  }
}
