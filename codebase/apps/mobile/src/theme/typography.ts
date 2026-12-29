import type { TextStyle } from "react-native";

/**
 * Playfair Display for titles, the brand mark and big numerals; Inter for
 * everything else (see the look-and-feel documentation).
 *
 * THE RULE THAT MATTERS: never set `fontWeight` alongside a custom
 * `fontFamily`. On Android that either synthesises a fake bold or is ignored
 * outright — weight is selected by picking a *face*. So nothing in this file
 * exposes a weight, and both eslint and scripts/check-tokens.mjs ban the prop.
 */

/**
 * Font family names.
 *
 * These keys must match the useFonts() map in src/lib/fonts.ts exactly:
 * with runtime font loading the map key IS the fontFamily on both platforms,
 * so no Platform.select is needed. (PostScript names only matter if we later
 * switch to the expo-font config plugin, which needs a dev build.)
 */
export const fonts = {
  serif600: "PlayfairDisplay_600SemiBold",
  serif700: "PlayfairDisplay_700Bold",
  sans400: "Inter_400Regular",
  sans500: "Inter_500Medium",
  sans600: "Inter_600SemiBold",
  sans700: "Inter_700Bold",
  sans800: "Inter_800ExtraBold",
} as const;

/**
 * The type scale, measured from the approved design.
 *
 * NOTE ON letterSpacing: React Native takes absolute POINTS, not ems. The
 * design's `.28em` at 10.5px is 2.94pt; `.18em` at 10px is 1.8pt. Treating an
 * em value as a point value is the most visible way to miss this design.
 */
export const type = {
  // --- Playfair ---
  /** The screen title inside a green header. */
  headerTitle: { fontFamily: fonts.serif600, fontSize: 15, lineHeight: 19 },
  /** Splash wordmark, "Welcome back". */
  display: { fontFamily: fonts.serif600, fontSize: 26, lineHeight: 31 },
  /** The splash Acme monogram. */
  monogram: { fontFamily: fonts.serif700, fontSize: 36, lineHeight: 42 },
  /**
   * The order reference on Order placed: "large, easy to read out over the
   * phone".
   */
  reference: {
    fontFamily: fonts.serif700,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: 1.2,
  },
  /** Serif card titles, e.g. an address label. */
  cardTitle: { fontFamily: fonts.serif600, fontSize: 13.5, lineHeight: 17 },

  // --- Inter ---
  sectionTitle: { fontFamily: fonts.sans700, fontSize: 13.5, lineHeight: 17 },
  productName: { fontFamily: fonts.sans700, fontSize: 12, lineHeight: 15 },
  price: { fontFamily: fonts.sans800, fontSize: 13.5, lineHeight: 17 },
  body: { fontFamily: fonts.sans400, fontSize: 12.5, lineHeight: 18 },
  bodyStrong: { fontFamily: fonts.sans600, fontSize: 12.5, lineHeight: 18 },
  meta: { fontFamily: fonts.sans400, fontSize: 10.5, lineHeight: 14 },
  metaStrong: { fontFamily: fonts.sans600, fontSize: 10.5, lineHeight: 14 },
  micro: { fontFamily: fonts.sans400, fontSize: 9.5, lineHeight: 13 },
  microStrong: { fontFamily: fonts.sans700, fontSize: 9.5, lineHeight: 13 },
  button: { fontFamily: fonts.sans700, fontSize: 13, lineHeight: 17 },

  /** UPPERCASE, widely spaced. "YOUR REFERENCE", "DELIVERY". */
  eyebrow: {
    fontFamily: fonts.sans600,
    fontSize: 10.5,
    lineHeight: 14,
    letterSpacing: 2.94,
    textTransform: "uppercase",
  },
  /** The tighter .18em variant, used inside cards. */
  label: {
    fontFamily: fonts.sans600,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
} as const satisfies Record<string, TextStyle>;
