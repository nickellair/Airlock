import path from "node:path";
import { defineConfig } from "prisma/config";

// One .env at the workspace root is the single config contract, documented by
// .env.example. Prisma 7 no longer loads it implicitly, and Node's built-in
// loader avoids adding a dotenv dependency.
//
// Failure is non-fatal on purpose: in CI, in a Docker build and in production
// the real environment supplies these values and no .env file exists.
// 12-factor III — the environment is the source of truth, the file is only a
// local convenience.
try {
  process.loadEnvFile(path.resolve(import.meta.dirname, "../../.env"));
} catch {
  // No .env file: fall through to the ambient environment.
}

const databaseUrl = process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",

  // Only migrate and introspect need a connection. `prisma generate` must work
  // without one, because it runs inside the Docker build where no database
  // exists. Omitting the key entirely lets Prisma report a clear error if a
  // command that does need it is run without DATABASE_URL set.
  ...(databaseUrl ? { datasource: { url: databaseUrl } } : {}),
});
