import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

/**
 * A Prisma client for the database tests.
 *
 * These tests run against the **seeded development database**, because the
 * point of them is to prove that the real seeded data survives the schema —
 * not that a hand-built fixture does. Run `pnpm db:reset` first if they fail
 * in a way that suggests missing rows.
 */
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "../../../.env"));
} catch {
  // CI supplies the environment directly.
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set; these tests need a database.");
}

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

/**
 * Runs a function inside a transaction that is always rolled back.
 *
 * The invariant tests have to mutate data — change a price, archive a product,
 * edit an address — to prove that frozen copies do not move. Rolling back
 * means they can do that against the shared seeded database without leaving it
 * altered for the next test or the next developer.
 */
export async function inRollback<T>(
  work: (tx: Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0]) => Promise<T>,
): Promise<T> {
  const sentinel = Symbol("rollback");
  let result: T;

  try {
    await prisma.$transaction(async (tx) => {
      result = await work(tx);
      // Abort so nothing written above is kept.
      throw sentinel;
    });
  } catch (error) {
    if (error !== sentinel) throw error;
  }

  return result!;
}
