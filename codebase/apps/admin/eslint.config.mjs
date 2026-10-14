import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * The extra rules below exist because the prototype drifted in exactly these
 * three ways, and a review convention did not hold:
 *   - ~15 raw hex values ended up inline despite a tokens-only design rule
 *   - card radius drifted to rounded-2xl / rounded-[22px], ignoring the token
 *   - there was no boundary between UI primitives and domain data
 */
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXAttribute[name.name='className'] Literal[value=/#[0-9A-Fa-f]{3,8}\\b/]",
          message:
            "Use a design token, not a hex value. Tokens live in src/app/globals.css, which is the only file allowed to contain hexes.",
        },
        {
          selector:
            "JSXAttribute[name.name='className'] Literal[value=/\\brounded-(2xl|3xl|\\[[0-9]+px\\])\\b/]",
          message:
            "Use the radius tokens: rounded-card (15px), rounded-control, rounded-icon, rounded-sheet.",
        },
      ],
    },
  },

  {
    // The design system must not learn about the domain, or it stops being
    // reusable and starts being the app.
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/lib/data/*", "@/lib/data", "@/lib/domain/*"],
              message:
                "components/ui must stay domain-free. Put domain-aware components in components/domain/ instead.",
            },
          ],
        },
      ],
    },
  },

  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
