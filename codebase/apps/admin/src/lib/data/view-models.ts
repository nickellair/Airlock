import type { Division, OrderStatus, Role } from "@app/contracts";

/**
 * Shapes the admin screens render.
 *
 * These are deliberately not in @app/contracts: they are joins and aggregates
 * that a list endpoint would return, not domain truth. Keeping them here means
 * the contract package stays the vocabulary both apps share, while the admin
 * can shape its tables as it likes.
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
  branchLabel: string;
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
