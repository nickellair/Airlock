#!/usr/bin/env node
/**
 * Raw SQL bypasses the client-scope Prisma extension entirely, which is the
 * one hole a type system cannot close. It is allowed only where scoping does
 * not apply: the health probe, and common/ where scoped helpers live.
 *
 * This exists as a script rather than a lint rule because oxlint does not
 * implement `no-restricted-syntax`.
 */
import { readFileSync } from "node:fs";
import { globSync } from "node:fs";
import path from "node:path";

const ROOT = new URL("..", import.meta.url);
const ALLOWED = [/^src\/health\//, /^src\/common\//, /^src\/generated\//];
const RAW_SQL = /\$(?:queryRaw|executeRaw)(?:Unsafe)?\b/;

const offenders = [];

for (const file of globSync("src/**/*.ts", { cwd: ROOT })) {
  const relative = file.split(path.sep).join("/");
  if (ALLOWED.some((pattern) => pattern.test(relative))) continue;

  const lines = readFileSync(new URL(file, ROOT), "utf8").split("\n");
  lines.forEach((line, index) => {
    if (RAW_SQL.test(line)) {
      offenders.push(`${relative}:${index + 1}  ${line.trim()}`);
    }
  });
}

if (offenders.length > 0) {
  console.error(
    "Raw SQL outside src/common/ and src/health/:\n" +
      offenders.map((offender) => `  ${offender}`).join("\n") +
      "\n\nIt bypasses the client-scope extension. Put it behind a scoped " +
      "helper in src/common/ instead.",
  );
  process.exit(1);
}

console.log("No raw SQL outside the allowed directories.");
