// Flat config for ESLint 9. The workspace `overrides` in pnpm-workspace.yaml
// pin eslint to 9.39.5 (eslint-config-expo bundles a react plugin that ESLint
// 10 breaks), so do not reach for ESLint-10-only config APIs here. This file
// is CommonJS because the package has no "type": "module".
const expoConfig = require("eslint-config-expo/flat");

module.exports = [
  ...expoConfig,
  {
    ignores: ["dist/*", ".expo/*", "scripts/*"],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Property[key.name='fontWeight']",
          message:
            "Pick a font face (fonts.sans700), not a weight. A custom fontFamily does not combine with fontWeight on Android. See src/theme/typography.ts.",
        },
        {
          selector:
            "Property[key.name=/^(shadowColor|shadowOffset|shadowOpacity|shadowRadius|elevation)$/]",
          message:
            "Use a shadow token: shadows.acme | goldGlow | orderBar | addressSelected. Android elevation is black and z-order-coupled; it cannot render a green-tinted shadow.",
        },
        {
          selector:
            "Property[key.name=/^(borderRadius|borderTopLeftRadius|borderTopRightRadius|borderBottomLeftRadius|borderBottomRightRadius)$/] > Literal",
          message:
            "Use a radius token from src/theme/spacing.ts (radii.card | control | icon | tile | pill | sheet).",
        },
      ],
    },
  },
  {
    // The design system must not learn about the domain, or it stops being a
    // design system and becomes the app. Same boundary as apps/admin.
    files: ["src/components/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/lib/data", "@/lib/data/*"],
              message:
                "components/ui must stay domain-free. Put domain-aware components in components/domain/.",
            },
          ],
        },
      ],
    },
  },
  {
    // The tokens themselves are where the literals live.
    files: ["src/theme/**/*.ts"],
    rules: { "no-restricted-syntax": "off" },
  },
];
