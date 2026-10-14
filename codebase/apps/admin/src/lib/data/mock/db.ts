import type { Client, Order, Product, Staff } from "@app/contracts";
import { APPROVED, CLIENTS, ORDERS, PRODUCTS, STAFF } from "./fixtures";

/**
 * A stand-in for the database, so the admin UI can be built and reviewed
 * before the API exists.
 *
 * IT IS NOT PERSISTENT. State lives in this module, which means:
 *   - edits are lost when the dev server restarts or hot-reloads this file
 *   - edits are not shared between server instances, so a deployment of this
 *     app behind more than one replica would behave incorrectly
 *
 * That is acceptable for a UI port and is the reason the whole of lib/data is
 * written as async functions with API-shaped signatures: when the NestJS API
 * lands, those function bodies become fetch calls and this file is deleted.
 * Nothing in app/ or components/ should need to change.
 */

export interface ApprovedRow {
  clientId: string;
  productId: string;
  clientPriceFils: number;
  moq?: number;
}

interface Db {
  products: Product[];
  clients: Client[];
  approved: ApprovedRow[];
  orders: Order[];
  staff: Staff[];
}

function seed(): Db {
  // Structured clones so mutations never write back into the parsed fixtures.
  return {
    products: structuredClone(PRODUCTS),
    clients: structuredClone(CLIENTS),
    approved: structuredClone(APPROVED),
    orders: structuredClone(ORDERS),
    staff: structuredClone(STAFF),
  };
}

export const db: Db = seed();

/** Restore the fixtures. Used by tests, and handy from a dev route. */
export function reseed(): void {
  Object.assign(db, seed());
}
