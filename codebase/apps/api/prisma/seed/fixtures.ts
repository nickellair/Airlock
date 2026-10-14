import { readFileSync } from "node:fs";
import path from "node:path";
import {
  approvedProductSchema,
  clientSchema,
  orderSchema,
  productSchema,
  staffSchema,
  type ApprovedProduct,
  type Client,
  type Order,
  type Product,
  type Staff,
} from "@app/contracts";

/**
 * Reads the seed data and refuses to proceed if anything is off.
 *
 * Every file is parsed through the contract schemas, so fixture drift and
 * contract drift both fail loudly here rather than writing junk into the
 * database. The assertions below then cover what a schema cannot: that the
 * relations between the files actually resolve.
 *
 * Regenerate the data with: pnpm --filter api fixtures
 */
const SEED_DATA = path.resolve(import.meta.dirname, "../seed-data");

function read(name: string): unknown {
  return JSON.parse(readFileSync(path.join(SEED_DATA, name), "utf8"));
}

export interface SeedFixtures {
  staff: Staff[];
  products: Product[];
  clients: Client[];
  approved: ApprovedProduct[];
  orders: Order[];
}

export function readFixtures(): SeedFixtures {
  return {
    staff: staffSchema.array().parse(read("staff.json")),
    products: productSchema.array().parse(read("products.json")),
    clients: clientSchema.array().parse(read("clients.json")),
    approved: approvedProductSchema.array().parse(read("approved.json")),
    orders: orderSchema.array().parse(read("orders.json")),
  };
}

/**
 * Checks the relations hold before a single row is written, so a broken
 * generator fails with a sentence rather than a foreign-key error 200 rows in.
 */
export function assertFixturesAreCoherent(fixtures: SeedFixtures): void {
  const { staff, products, clients, approved, orders } = fixtures;

  const productIds = new Set(products.map((product) => product.id));
  const clientIds = new Set(clients.map((client) => client.id));
  const staffIds = new Set(staff.map((member) => member.id));
  const problems: string[] = [];

  for (const code of ["code"] as const) {
    const duplicates = products.length - new Set(products.map((p) => p[code])).size;
    if (duplicates > 0) problems.push(`${duplicates} duplicate product ${code}s`);
  }

  for (const client of clients) {
    if (client.accountManagerId && !staffIds.has(client.accountManagerId)) {
      problems.push(`${client.code}: unknown account manager ${client.accountManagerId}`);
    }
    const labels = client.addresses.map((address) => address.label);
    if (new Set(labels).size !== labels.length) {
      problems.push(`${client.code}: duplicate address labels`);
    }
  }

  for (const item of approved) {
    if (!clientIds.has(item.clientId)) {
      problems.push(`approved line references unknown client ${item.clientId}`);
    }
    if (!productIds.has(item.productId)) {
      problems.push(`approved line references unknown product ${item.productId}`);
    }
  }

  for (const order of orders) {
    const client = clients.find((candidate) => candidate.id === order.clientId);
    if (!client) {
      problems.push(`${order.reference}: unknown client ${order.clientId}`);
      continue;
    }

    const address = client.addresses.find(
      (candidate) => candidate.id === order.addressId,
    );
    if (!address) {
      problems.push(`${order.reference}: address ${order.addressId} is not ${client.code}'s`);
      continue;
    }

    // The seed links each order to version 1 of its address rather than
    // writing a separate snapshot. That is only correct if the order's frozen
    // copy already matches the address it points at — so prove it here.
    if (JSON.stringify(address) !== JSON.stringify(order.address)) {
      problems.push(
        `${order.reference}: frozen address differs from ${address.label}; ` +
          `the seed cannot reuse version 1`,
      );
    }

    for (const line of order.lines) {
      if (!productIds.has(line.productId)) {
        problems.push(`${order.reference}: line references unknown product ${line.productId}`);
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(
      `The seed data is not coherent:\n${problems.map((p) => `  - ${p}`).join("\n")}\n\n` +
        `Regenerate it with: pnpm --filter api fixtures`,
    );
  }
}
