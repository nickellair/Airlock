import {
  meetsMinimumOrderValue,
  minimumQuantity,
  orderTotals,
  raiseToMinimum,
  shortfallToMinimumFils,
  type AssistantCartProposal,
  type ClientProductRow,
} from "@app/contracts";

/** A line of the cart on the phone, as the device reported it. */
export interface DeviceCartLine {
  productId: string;
  quantity: number;
}

/**
 * One thing the assistant was asked to put in the cart.
 *
 * `add` is "five more of these". `atLeast` is "make sure there are five",
 * which is what a reorder means: asking twice for last week's order should
 * not double it.
 */
export interface CartRequest {
  productId: string;
  quantity: number;
  mode: "add" | "atLeast";
}

/** An item that cannot be ordered, by id, by the name frozen on an order, or both. */
export interface UnavailableItem {
  productId?: string;
  name?: string;
}

/** A line of a past order, as far as a reorder needs it. */
export interface PastOrderLine {
  /** Empty when the product was deleted outright. */
  productId: string;
  name: string;
  quantity: number;
}

/** How many recent orders decide what is usual, and how many must agree. */
const USUAL_WINDOW = 5;
const USUAL_THRESHOLD = 2;

/**
 * Works out what the cart on the phone should hold after a request.
 *
 * A pure function on purpose. It reads nothing and writes nothing: the API
 * keeps no cart and places no order, so all this can do is describe lines for
 * the app to set and say what the whole cart would then come to.
 *
 * `known` is every product the server has resolved for this client in this
 * request. That list is the only thing that decides what may be proposed.
 * A product id that is not in it was not found on the client's range, whoever
 * supplied it, and is reported as unavailable.
 *
 * Three rules hold whatever is asked:
 *  - a quantity below the product's minimum is raised to it, and the proposal
 *    records what was asked for so the client can be told;
 *  - a line is only ever added or raised, never lowered or removed, and a
 *    cart line nobody asked about is not listed at all;
 *  - the totals and the minimum order value are for the whole cart, using the
 *    same functions the Cart screen and order placement use.
 */
export function proposeCart(input: {
  deviceCart: readonly DeviceCartLine[];
  known: readonly ClientProductRow[];
  requests: readonly CartRequest[];
}): AssistantCartProposal {
  const products = new Map(input.known.map((row) => [row.productId, row]));
  const unavailable: UnavailableItem[] = [];

  // What the phone holds today, for the lines that can still be ordered.
  const held = new Map<string, number>();
  for (const line of input.deviceCart) {
    if (products.has(line.productId)) {
      held.set(line.productId, (held.get(line.productId) ?? 0) + line.quantity);
    } else {
      unavailable.push({ productId: line.productId });
    }
  }

  // What each requested product should hold before the minimum is applied.
  const wanted = new Map<string, number>();
  for (const request of input.requests) {
    if (!products.has(request.productId)) {
      if (!unavailable.some((item) => item.productId === request.productId)) {
        unavailable.push({ productId: request.productId });
      }
      continue;
    }

    const current = wanted.get(request.productId) ?? held.get(request.productId) ?? 0;
    wanted.set(
      request.productId,
      request.mode === "add"
        ? current + request.quantity
        : Math.max(current, request.quantity),
    );
  }

  const lines: AssistantCartProposal["lines"] = [];
  const resulting = new Map(held);

  for (const [productId, asked] of wanted) {
    const row = products.get(productId)!;
    const quantity = raiseToMinimum(asked, minimumQuantity(row.moq, undefined));

    resulting.set(productId, quantity);

    // Nothing to set when the cart already holds this many.
    if (quantity === held.get(productId)) continue;

    lines.push({
      product: row,
      quantity,
      ...(quantity > asked ? { raisedFrom: asked } : {}),
    });
  }

  const totals = orderTotals(
    [...resulting].map(([productId, quantity]) => ({
      quantity,
      unitPriceFils: products.get(productId)!.clientPriceFils,
    })),
  );

  return {
    lines,
    unavailable,
    totals,
    meetsMinimum: meetsMinimumOrderValue(totals),
    shortfallFils: shortfallToMinimumFils(totals),
  };
}

/**
 * Turns a past order into requests for today's cart.
 *
 * Only the product and the quantity are taken from the old order. The price
 * is whatever the client's range says now, because the proposal is built from
 * `orderable` and never from the order's frozen copy. Anything that is no
 * longer on the range is reported by the name the order froze, which is the
 * only name it still has.
 */
export function reorderRequests(
  lines: readonly PastOrderLine[],
  orderable: readonly ClientProductRow[],
): { requests: CartRequest[]; unavailable: UnavailableItem[] } {
  const ids = new Set(orderable.map((row) => row.productId));
  const requests: CartRequest[] = [];
  const unavailable: UnavailableItem[] = [];

  for (const line of lines) {
    if (line.productId && ids.has(line.productId)) {
      requests.push({
        productId: line.productId,
        quantity: line.quantity,
        mode: "atLeast",
      });
    } else {
      unavailable.push({
        ...(line.productId ? { productId: line.productId } : {}),
        name: line.name,
      });
    }
  }

  return { requests, unavailable };
}

/**
 * What a client "usually" orders: the items in at least two of their last
 * five orders, at the quantity of the most recent order that held each.
 *
 * `orders` is newest first. Null when there are fewer than two orders,
 * because one order is a single purchase and not a habit.
 */
export function usualRequests(
  orders: readonly (readonly PastOrderLine[])[],
  orderable: readonly ClientProductRow[],
): { requests: CartRequest[]; unavailable: UnavailableItem[] } | null {
  const recent = orders.slice(0, USUAL_WINDOW);

  if (recent.length < USUAL_THRESHOLD) return null;

  const seen = new Map<string, { line: PastOrderLine; count: number }>();

  for (const order of recent) {
    const inThisOrder = new Set<string>();

    for (const line of order) {
      const key = line.productId || line.name;
      if (inThisOrder.has(key)) continue;
      inThisOrder.add(key);

      const entry = seen.get(key);
      // The first sighting is the newest order, so its quantity is kept.
      if (entry) entry.count += 1;
      else seen.set(key, { line, count: 1 });
    }
  }

  const usual = [...seen.values()]
    .filter((entry) => entry.count >= USUAL_THRESHOLD)
    .map((entry) => entry.line);

  return reorderRequests(usual, orderable);
}
