#!/usr/bin/env node
/**
 * Copies only the images the fixtures actually reference.
 *
 *   node scripts/copy-media.mjs
 *
 * It copies from SOURCE, a media folder far larger than what the fixtures
 * point at, so copying it wholesale would bloat every `docker build` of the
 * admin image for files nothing renders.
 *
 * SOURCE (prototype/public at the repository root) is no longer in the
 * repository, so this script stops with an error until a media source is
 * chosen. Product photos are off for now and products show their placeholder.
 *
 * Run after the API's build-fixtures.mjs. Safe to re-run.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(here, "..");
// The fixtures live with the database now; the images stay here.
const FIXTURES = path.resolve(APP, "../api/prisma/seed-data");
const SOURCE = path.resolve(APP, "../../../prototype/public");
const DEST = path.join(APP, "public");

function referencedImages() {
  const urls = new Set();

  for (const file of fs.readdirSync(FIXTURES)) {
    if (!file.endsWith(".json")) continue;
    const json = fs.readFileSync(path.join(FIXTURES, file), "utf8");
    // Pick up any /media/... path, whatever record it sits on.
    for (const match of json.matchAll(/"(\/media\/[^"]+)"/g)) {
      urls.add(match[1]);
    }
  }

  return [...urls].sort();
}

function main() {
  if (!fs.existsSync(SOURCE)) {
    throw new Error(
      `Cannot find the prototype's public folder at ${SOURCE}. ` +
        `It is the source of product photography; see wiki/engineering.`,
    );
  }

  const urls = referencedImages();
  let copied = 0;
  const missing = [];

  for (const url of urls) {
    const from = path.join(SOURCE, url);
    const to = path.join(DEST, url);

    if (!fs.existsSync(from)) {
      missing.push(url);
      continue;
    }

    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    copied += 1;
  }

  console.log(`Copied ${copied} of ${urls.length} referenced images.`);

  if (missing.length > 0) {
    // Not fatal: Thumb falls back to its gradient rather than a broken image.
    console.warn(`\n${missing.length} referenced image(s) not found in the prototype:`);
    for (const url of missing) console.warn(`  ${url}`);
    process.exitCode = 1;
  }
}

main();
