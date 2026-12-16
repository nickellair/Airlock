import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { assertFixturesAreCoherent, readFixtures } from "./seed/fixtures.js";
import {
  seedApprovedProducts,
  seedClients,
  seedContact,
  seedOrders,
  seedProducts,
  seedStaff,
} from "./seed/steps.js";

/**
 * Seeds the development database from the generated, synthetic fixtures.
 *
 *   pnpm db:seed                 (or automatically, via prisma migrate reset)
 *   pnpm db:seed -- --reset      wipe the tables first
 *
 * Run through tsx, not node: Prisma 7's generated client uses .js specifiers
 * that point at .ts files, and Node will not rewrite them.
 *
 * The data is the same JSON the admin app's mock renders, so the database and
 * that UI show identical rows — which is what makes a wiring bug
 * distinguishable from a data difference once the admin talks to the API.
 */

// One .env at the workspace root is the config contract. Same tolerance as
// prisma.config.ts: in CI the real environment supplies these values.
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "../../../.env"));
} catch {
  // No .env file: fall through to the ambient environment.
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL is not set. Copy .env.example to .env, or export it.",
  );
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

/** Truncate in foreign-key order. Only for `--reset`. */
async function wipe(): Promise<void> {
  await prisma.orderEvent.deleteMany();
  await prisma.orderLine.deleteMany();
  await prisma.order.deleteMany();
  await prisma.approvedProduct.deleteMany();
  await prisma.addressVersion.deleteMany();
  await prisma.address.deleteMany();
  await prisma.product.deleteMany();
  await prisma.client.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.contactPoint.deleteMany();
  await prisma.acmeContact.deleteMany();
}

async function main(): Promise<void> {
  const fixtures = readFixtures();
  assertFixturesAreCoherent(fixtures);

  if (process.argv.includes("--reset")) {
    console.log("Wiping existing rows…");
    await wipe();
  }

  const staffIds = await seedStaff(prisma, fixtures);
  const productIds = await seedProducts(prisma, fixtures);
  const { clientIds, addressIds } = await seedClients(prisma, fixtures, staffIds);
  const approved = await seedApprovedProducts(
    prisma,
    fixtures,
    clientIds,
    productIds,
  );
  const orders = await seedOrders(prisma, fixtures, {
    clientIds,
    addressIds,
    productIds,
    staffIds,
  });
  await seedContact(prisma);

  const counts = {
    Staff: await prisma.staff.count(),
    Product: await prisma.product.count(),
    Client: await prisma.client.count(),
    Address: await prisma.address.count(),
    AddressVersion: await prisma.addressVersion.count(),
    ApprovedProduct: await prisma.approvedProduct.count(),
    Order: await prisma.order.count(),
    OrderLine: await prisma.orderLine.count(),
    OrderEvent: await prisma.orderEvent.count(),
    ContactPoint: await prisma.contactPoint.count(),
  };

  console.log("Seeded from prisma/seed-data:");
  for (const [table, count] of Object.entries(counts)) {
    console.log(`  ${table.padEnd(16)} ${String(count).padStart(4)}`);
  }
  console.log(
    `\n(${approved} approved lines written, ${orders} new order${orders === 1 ? "" : "s"})`,
  );
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
