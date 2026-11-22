import type { ClientProductRow, Division, OrderStatus } from "@app/contracts";

/**
 * Shapes the screens render.
 *
 * These sit between the contract types and the components so that a screen
 * never reaches into a fixture and never does arithmetic. Phase 2 replaces the
 * functions in ./index.ts with API calls returning these same shapes, and no
 * component changes.
 */

/**
 * A product on the Shop screen.
 *
 * This used to extend ApprovedProductRow locally with the four fields the
 * customer app needs and the admin's list did not: category, division, brand
 * and tag. The note here said to raise it "when GET /clients/me/products is
 * designed", and that endpoint now exists and returns exactly those fields as
 * ClientProductRow.
 *
 * So this is an alias rather than an extension: there is one definition, in
 * the contract both ends import, and the two cannot drift. The name stays
 * because the screens read better for it.
 */
export type ShopProduct = ClientProductRow;

/** One division on the Shop's division row, with its item count. */
export interface DivisionSummary {
  name: Division;
  count: number;
}

/** One tile on the Shop's category rail. */
export interface CategorySummary {
  name: string;
  count: number;
}

/** A category heading plus its products, for the grouped product list. */
export interface ProductSection {
  category: string;
  data: ShopProduct[];
}

/** A line in the cart. Quantity is the only thing the client controls. */
export interface CartLine {
  product: ShopProduct;
  quantity: number;
}

/** An order as the Orders list shows it. */
export interface OrderCardVM {
  reference: string;
  status: OrderStatus;
  placedAt: string;
  addressLabel: string;
  itemCount: number;
  estimatedTotalFils: number;
  /** The first few lines, for the "4 x Mozzarella Shredded..." preview. */
  preview: { quantity: number; name: string }[];
  /**
   * Acme reduced or withdrew something on this order.
   *
   * The card is the only place in the list that deviates when this is true,
   * which is the whole mechanism: one card differing from its neighbours is
   * noticed, and a second marker on every card would be noticed by nobody.
   */
  revised: boolean;
  /** How many items Acme could not supply in full. Zero when none. */
  shortItems: number;
  /**
   * Acme's sales order number, once entered. Only the Acme Assistant's order card
   * sets it, because "what is the SO number" is a question it answers; the
   * Orders list leaves it to the order's own screen.
   */
  soNumber?: string;
}
