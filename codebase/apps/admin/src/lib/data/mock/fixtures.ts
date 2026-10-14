import {
  approvedProductSchema,
  clientSchema,
  orderSchema,
  productSchema,
  staffSchema,
} from "@app/contracts";
import approvedJson from "../fixtures/approved.json";
import clientsJson from "../fixtures/clients.json";
import ordersJson from "../fixtures/orders.json";
import productsJson from "../fixtures/products.json";
import staffJson from "../fixtures/staff.json";

/**
 * The generated fixtures, parsed through the contract schemas once at module
 * load.
 *
 * This validation is the most valuable few lines in the data layer: it means
 * the generator's output is continuously checked against @app/contracts, so
 * fixture drift and contract drift both fail loudly at startup instead of
 * quietly becoming `any` somewhere in a component.
 *
 * Regenerate with:  node scripts/build-fixtures.mjs && node scripts/copy-media.mjs
 */
export const PRODUCTS = productSchema.array().parse(productsJson);
export const CLIENTS = clientSchema.array().parse(clientsJson);
export const APPROVED = approvedProductSchema.array().parse(approvedJson);
export const ORDERS = orderSchema.array().parse(ordersJson);
export const STAFF = staffSchema.array().parse(staffJson);
