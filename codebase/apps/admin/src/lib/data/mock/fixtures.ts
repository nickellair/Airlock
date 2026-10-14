import {
  approvedProductSchema,
  clientSchema,
  orderSchema,
  productSchema,
  staffSchema,
} from "@app/contracts";
import approvedJson from "../../../../../api/prisma/seed-data/approved.json";
import clientsJson from "../../../../../api/prisma/seed-data/clients.json";
import ordersJson from "../../../../../api/prisma/seed-data/orders.json";
import productsJson from "../../../../../api/prisma/seed-data/products.json";
import staffJson from "../../../../../api/prisma/seed-data/staff.json";

/**
 * The generated fixtures, parsed through the contract schemas once at module
 * load.
 *
 * This validation is the most valuable few lines in the data layer: it means
 * the generator's output is continuously checked against @app/contracts, so
 * fixture drift and contract drift both fail loudly at startup instead of
 * quietly becoming `any` somewhere in a component.
 *
 * The files live in apps/api/prisma/seed-data: the database owns the dev
 * dataset, and this mock borrows it until the admin talks to the real API.
 *
 * Regenerate with:  pnpm fixtures  (from codebase/)
 */
export const PRODUCTS = productSchema.array().parse(productsJson);
export const CLIENTS = clientSchema.array().parse(clientsJson);
export const APPROVED = approvedProductSchema.array().parse(approvedJson);
export const ORDERS = orderSchema.array().parse(ordersJson);
export const STAFF = staffSchema.array().parse(staffJson);
