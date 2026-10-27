import type {
  ApprovedProductRow,
  Division,
  OrderStatus,
  ProductTag,
} from "@app/contracts";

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
 * `ApprovedProductRow` is the contract's shape for a client's approved range,
 * but it is missing four things the customer app needs that the admin's own
 * list did not: `category` (grouping, the chip row and the tile rail),
 * `division` (the "Shop by division" row), `brand` (search matches "name, code
 * or brand") and `tag` (the "Best seller" badge).
 *
 * Extended here rather than in @app/contracts on purpose: there is no shop
 * endpoint yet, so adding fields to the shared package would be guessing at a
 * response nobody serves. Raise it when GET /clients/me/products is designed.
 */
export interface ShopProduct extends ApprovedProductRow {
  division: Division;
  category: string;
  brand: string;
  tag?: ProductTag;
}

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
}
