#!/usr/bin/env node
/**
 * The token guard.
 *
 * apps/admin learned this the hard way: "the prototype let ~15 hexes leak into
 * components and they are tedious to find again", and "a review convention did
 * not hold". So this is a build step, not a convention.
 *
 * Three bans, each with a message naming the token to use instead — a grep
 * with a bad error message is just another convention.
 */
import { readFileSync } from "node:fs";
import { glob } from "node:fs/promises";

const THEME = "src/theme/";

const RULES = [
  {
    name: "hex colour",
    re: /#[0-9a-f]{3,8}\b/i,
    allow: (f) => f.startsWith(THEME),
    hint: "Move it into src/theme/colors.ts and import the token.",
  },
  {
    name: "rgb()/rgba() literal",
    re: /\brgba?\(/,
    allow: (f) => f.startsWith(THEME),
    hint: "Use colors.alpha.* or a shadow token from src/theme/shadows.ts.",
  },
  {
    name: "fontWeight",
    re: /\bfontWeight\s*:/,
    allow: () => false,
    hint:
      "Pick a font face (fonts.sans700), not a weight. A custom fontFamily does " +
      "not combine with fontWeight on Android — it fakes or ignores the bold. " +
      "See src/theme/typography.ts.",
  },
];

// Lines that are prose about a value, not a value.
const isComment = (line) => /^\s*(\/\/|\*|\/\*)/.test(line);

let failures = 0;

for await (const file of glob("src/**/*.{ts,tsx}")) {
  const lines = readFileSync(file, "utf8").split("\n");

  lines.forEach((line, i) => {
    if (isComment(line)) return;

    for (const rule of RULES) {
      if (rule.allow(file) || !rule.re.test(line)) continue;
      console.error(
        `${file}:${i + 1}  ${rule.name} — ${line.trim()}\n    ${rule.hint}`,
      );
      failures += 1;
    }
  });
}

if (failures > 0) {
  console.error(`\ncheck:tokens failed — ${failures} violation(s).`);
  process.exit(1);
}

console.log("check:tokens passed.");
