import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Inter_800ExtraBold } from "@expo-google-fonts/inter/800ExtraBold";
import { PlayfairDisplay_600SemiBold } from "@expo-google-fonts/playfair-display/600SemiBold";
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display/700Bold";

/**
 * The seven faces the design uses, ~2MB in total.
 *
 * IMPORT THE PER-WEIGHT SUBPATHS, never the package root. The barrel index of
 * @expo-google-fonts/inter require()s all 18 of its TTFs (~8MB) and
 * playfair-display all 14 (~4MB), so a root import silently ships ~12MB of
 * fonts in the bundle. If the app size jumps, check these imports first.
 *
 * The keys here ARE the fontFamily values used in src/theme/typography.ts —
 * with runtime loading there is no PostScript-name indirection and no
 * Platform.select. Keep the two files in step.
 */
export const FONT_MAP = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
};
