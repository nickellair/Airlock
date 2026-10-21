import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { passwordSchema } from "@app/contracts";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { hashPassword } from "../src/auth/secrets.js";

/**
 * Creates the one administrator who can sign in without email.
 *
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='…' pnpm admin:bootstrap
 *
 * Why this exists: every other way into the system needs a working mailbox.
 * Sign-in sends a code, and setting a password is behind the session guard —
 * so a freshly deployed environment whose sender domain is not yet verified
 * has no way in at all. This is the one door that does not depend on mail.
 *
 * It is deliberately a script and not a seed step. The seed is development
 * data; this writes a real credential and is run deliberately, once, against
 * whichever database DATABASE_URL points at.
 *
 * Idempotent: running it again resets the password on the same account rather
 * than creating a second one, which is also how you recover from a lost one.
 *
 * Run through tsx, like the seed: Prisma 7's generated client uses .js
 * specifiers that point at .ts files, and Node will not rewrite them.
 */

// Same tolerance as prisma.config.ts: in production the real environment
// supplies these and no .env file exists.
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "../../../.env"));
} catch {
  // No .env file: fall through to the ambient environment.
}

const ALL_PERMISSIONS = [
  "manageProducts",
  "manageClients",
  "managePricing",
  "viewOrders",
  "updateOrderStatus",
  "manageUsers",
] as const;

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set. Both ADMIN_EMAIL and ADMIN_PASSWORD are required.`);
    process.exit(1);
  }
  return value;
}

async function main(): Promise<void> {
  const email = required("ADMIN_EMAIL").trim().toLowerCase();
  const password = required("ADMIN_PASSWORD");
  const name = process.env.ADMIN_NAME?.trim() || "Administrator";

  // The same rule the admin panel applies, so a password set here can also be
  // changed there without suddenly being invalid.
  const checked = passwordSchema.safeParse(password);
  if (!checked.success) {
    console.error(`ADMIN_PASSWORD rejected: ${checked.error.issues[0]?.message}`);
    process.exit(1);
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

  try {
    const passwordHash = await hashPassword(password);
    const now = new Date();

    const existing = await prisma.staff.findUnique({
      where: { email },
      select: { id: true },
    });

    const staff = await prisma.staff.upsert({
      where: { email },
      create: {
        name,
        email,
        role: "Administrator",
        permissions: [...ALL_PERMISSIONS],
        status: "active",
        passwordHash,
        passwordSetAt: now,
      },
      // An existing account keeps its name and role; only the credential and
      // its status are forced, so this doubles as password recovery.
      update: {
        status: "active",
        passwordHash,
        passwordSetAt: now,
      },
      select: { id: true, email: true, name: true, role: true },
    });

    // The password is never printed, and never logged by the caller either.
    console.log(existing ? "Password reset for an existing account:" : "Administrator created:");
    console.log(`  email : ${staff.email}`);
    console.log(`  name  : ${staff.name}`);
    console.log(`  role  : ${staff.role}`);
    console.log(`  id    : ${staff.id}`);
    console.log("\nSign in at the admin panel with the password branch, then change it.");
  } finally {
    await prisma.$disconnect();
  }
}

await main();
