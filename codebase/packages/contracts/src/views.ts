import type { Division, ProductTag } from "./product.js";
import type { OrderStatus } from "./order.js";
import type { Role } from "./staff.js";

/**
 * The shapes list endpoints return.
 *
 * These are joins and aggregates rather than domain truth, which is why they
 * are kept apart from the entity schemas in this package. They live here
 * because the API returns them and the admin renders them, so both sides need
 * the type — and a parity test can then compare the two implementations
 * directly.
 *
 * They are interfaces rather than zod schemas on purpose: nothing validates a
 * response against them, so a schema would be unused ceremony.
 */

/** One page of results, as a list endpoint would return it. */
export interface Page<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const PAGE_SIZE = 50;

export interface OrderListItem {
  reference: string;
  status: OrderStatus;
  clientId: string;
  clientName: string;
  /** C-CPK-001. Sits under the name in the order book, not in a column of
   * its own: the table already carries eight. */
  clientCode: string;
  branchLabel: string;
  /**
   * Acme's ship-to code for that address, when it has one.
   *
   * Optional: see addressSchema.code. The order book shows it under the
   * label only where the two differ. Where the label is itself the code,
   * which is most of Acme's addresses, it is shown once and marked as a code.
   */
  addressCode?: string;
  placedAt: string;
  itemCount: number;
  /** Subtotal + VAT, so the table shows what the client was quoted. */
  estimatedTotalFils: number;
  soNumber?: string;
}

export interface ClientSummary {
  id: string;
  code: string;
  name: string;
  contactName: string;
  email: string;
  status: "active" | "inactive";
  approvedCount: number;
  addressCount: number;
}

export interface ProductRow {
  id: string;
  code: string;
  name: string;
  division: Division;
  category: string;
  packing: string;
  unit: string;
  basePriceFils: number;
  imageUrl?: string;
  status: "active" | "inactive";
  /** How many clients have this product in their approved range. */
  clientCount: number;
}

export interface ApprovedProductRow {
  productId: string;
  code: string;
  name: string;
  packing: string;
  unit: string;
  imageUrl?: string;
  basePriceFils: number;
  clientPriceFils: number;
  moq?: number;
  /** True when this client pays something other than the base price. */
  isCustomPrice: boolean;
}

/**
 * The same row, as the customer app needs it.
 *
 * ApprovedProductRow is the admin's shape: it answers "what may this client
 * order, at what price". The customer app also has to group by category,
 * filter by division, match a search against brand and badge a tag, so those
 * four come across too.
 *
 * apps/mobile carried exactly these four as a local extension while there was
 * no endpoint to define them, with a note to raise it "when GET
 * /clients/me/products is designed". This is that shape, now that it is.
 */
export interface ClientProductRow extends ApprovedProductRow {
  division: Division;
  category: string;
  brand: string;
  tag?: ProductTag;
}

export interface ClientAccessRow {
  clientId: string;
  clientName: string;
  clientCode: string;
  clientPriceFils: number;
}

export interface StaffRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "active" | "inactive";
  lastSignInAt?: string;
  permissionCount: number;
}
