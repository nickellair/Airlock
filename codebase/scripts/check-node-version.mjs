#!/usr/bin/env node
// .tool-versions owns the Node version on developer machines; the Dockerfile
// FROM tag owns it at build and in production. One source of truth is not
// achievable across those two mechanisms, so assert they agree instead.
// Run in CI. Exits non-zero on drift.
import { readFileSync } from "node:fs";
import { globSync } from "node:fs";

const root = new URL("..", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

const pinned = read(".tool-versions")
  .split("\n")
  .find((line) => line.startsWith("nodejs "))
  ?.split(/\s+/)[1];

if (!pinned) {
  console.error("Could not find a nodejs pin in .tool-versions");
  process.exit(1);
}

const dockerfiles = globSync("apps/*/Dockerfile", { cwd: root });
let failed = false;

for (const file of dockerfiles) {
  const tags = [...read(file).matchAll(/^FROM node:([^\s-]+)/gm)].map((m) => m[1]);
  for (const tag of tags) {
    if (tag !== pinned) {
      console.error(
        `${file}: FROM node:${tag} does not match .tool-versions (${pinned})`,
      );
      failed = true;
    }
  }
}

if (failed) {
  process.exit(1);
}
console.log(
  `Node version consistent across .tool-versions and ${dockerfiles.length} Dockerfile(s): ${pinned}`,
);
