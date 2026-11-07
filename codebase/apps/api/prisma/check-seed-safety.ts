import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { readFixtures } from "./seed/fixtures.js";

/**
 * Counts what a re-seed would overwrite, before it overwrites it.
 *
 *   pnpm --filter api seed:preflight
 *
 * Why this exists. `pnpm db:seed` reads as safe: it takes no `--reset`, it is
 * run twice in CI to prove idempotency, and it never rewrites an order. None of
 * that makes it safe against a database somebody has been *using*. Every step
 * upserts on a natural key with `update: fields`, and those field sets include
 * columns the admin panel owns:
 *
 *   product.imageUrl  a photo uploaded through the admin lives under
 *                     /media/products/. No fixture points there, so a re-seed
 *                     resets the column to the fixture path and the blob is
 *                     left with nothing referencing it. This is the one loss
 *                     that cannot be undone from the UI, so it fails the run.
 *   client.email      pointing a client at a tester's inbox is an edit to this
 *                     column, and a re-seed reverts it to the fixture address.
 *                     Redoing it is two clicks, so this only warns.
 *   address.removedAt the address upsert sets it back to null, so an address an
 *                     Administrator removed comes back. Warns.
 *
 * Orders are safe: `seedOrders` skips any reference that already exists rather
 * than upserting, because an order is frozen once placed.
 *
 * Set SEED_FORCE=1 to proceed anyway. Do that only when the orphaned blobs are
 * genuinely expendable, because nothing else will be pointing at them
 * afterwards.
 *
 * Run through tsx, like the seed and the admin bootstrap: Prisma 7's generated
 * client uses .js specifiers that point at .ts files, and Node will not rewrite
 * them.
 */

// Same tolerance as prisma.config.ts: in CI the real environment supplies these
// and no .env file exists.
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "../../../.env"));
} catch {
  // No .env file: fall through to the ambient environment.
}

/** Where the admin panel writes an uploaded photo. No fixture uses this path. */
const UPLOAD_PREFIX = "/media/products/";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Export it, or copy .env.example.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

/** At most `n` examples, so a wide problem still prints a readable report. */
function sample<T>(rows: readonly T[], n = 5): readonly T[] {
  return rows.slice(0, n);
}

async function main(): Promise<void> {
  const fixtures = readFixtures();

  const fixtureClientEmail = new Map(
    fixtures.clients.map((c) => [c.code, c.email.trim().toLowerCase()]),
  );
  const fixtureAddressLabels = new Map(
    fixtures.clients.map(
      (c) => [c.code, new Set(c.addresses.map((a) => a.label))] as const,
    ),
  );

  // ---------------------------------------------------------------- products
  const uploaded = await prisma.product.findMany({
    where: { imageUrl: { startsWith: UPLOAD_PREFIX } },
    select: { code: true, name: true, imageUrl: true },
    orderBy: { code: "asc" },
  });

  // ----------------------------------------------------------------- clients
  const liveClients = await prisma.client.findMany({
    select: { code: true, name: true, email: true },
    orderBy: { code: "asc" },
  });
  const divergedEmails = liveClients.filter((c) => {
    const fixture = fixtureClientEmail.get(c.code);
    // A client the fixtures do not know is not touched by the seed at all.
    return fixture !== undefined && fixture !== c.email.trim().toLowerCase();
  });

  // --------------------------------------------------------------- addresses
  const removedAddresses = await prisma.address.findMany({
    where: { removedAt: { not: null } },
    select: { label: true, line: true, client: { select: { code: true } } },
  });
  const wouldResurrect = removedAddresses.filter((a) =>
    fixtureAddressLabels.get(a.client.code)?.has(a.label),
  );

  // ------------------------------------------------------------------ orders
  const orderCount = await prisma.order.count();

  // ------------------------------------------------------------------ report
  console.log("Seed preflight");
  console.log(`  products in fixtures            ${fixtures.products.length}`);
  console.log(`  clients in fixtures             ${fixtures.clients.length}`);
  console.log(`  orders already in the database   ${orderCount} (never rewritten)`);
  console.log("");

  if (divergedEmails.length > 0) {
    console.warn(
      `WARNING: ${divergedEmails.length} client email(s) differ from the fixtures and will be reverted:`,
    );
    for (const c of sample(divergedEmails)) {
      console.warn(
        `  ${c.code} ${c.name}: ${c.email} -> ${fixtureClientEmail.get(c.code)}`,
      );
    }
    console.warn("  Redo this in the admin panel after seeding.\n");
  }

  if (wouldResurrect.length > 0) {
    console.warn(
      `WARNING: ${wouldResurrect.length} removed address(es) will come back, because the seed sets removedAt to null:`,
    );
    for (const a of sample(wouldResurrect)) {
      console.warn(`  ${a.client.code} ${a.label}: ${a.line}`);
    }
    console.warn("  Only an Administrator can remove them again.\n");
  }

  if (uploaded.length === 0) {
    console.log("No uploaded product photos would be orphaned. Safe to seed.");
    return;
  }

  console.error(
    `${uploaded.length} product(s) carry a photo uploaded through the admin panel.`,
  );
  console.error(
    `Re-seeding resets imageUrl to the fixture path, leaving those blobs with nothing referencing them:`,
  );
  for (const p of sample(uploaded)) {
    console.error(`  ${p.code} ${p.name}: ${p.imageUrl}`);
  }
  if (uploaded.length > 5) {
    console.error(`  ... and ${uploaded.length - 5} more`);
  }

  if (process.env.SEED_FORCE === "1") {
    console.error("\nSEED_FORCE=1 is set. Continuing, and those blobs become orphans.");
    return;
  }

  console.error(
    "\nRefusing to seed. Set SEED_FORCE=1 if the orphaned blobs are expendable.",
  );
  process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
