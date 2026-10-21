import type { BoxShadowValue, ViewStyle } from "react-native";

/**
 * Shadows: soft, long and slightly green. Never harsh black.
 *
 * WHY boxShadow AND NOT elevation. React Native 0.86 ships `boxShadow` as a
 * stable, cross-platform ViewStyle prop. The legacy Android path is
 * `elevation`, which is BLACK and tied to z-order — it physically cannot
 * render "0 24px 60px rgba(11,61,46,0.22)". So boxShadow is the real token and
 * `legacy` is kept only as documentation and as a fallback for Android < 9,
 * where outset box shadows are unsupported (those devices lose a decorative
 * shadow, which is acceptable).
 *
 * Conversion rule for the legacy row: iOS shadowRadius is roughly the CSS blur
 * halved.
 *
 * GOTCHA: a boxShadow is clipped by `overflow: "hidden"` on the same view.
 * Put the shadow on a wrapper and the clipping on the child.
 */
interface Shadow {
  boxShadow: readonly BoxShadowValue[];
  legacy: ViewStyle;
}

const shadow = (
  offsetY: number,
  blurRadius: number,
  color: string,
  legacy: ViewStyle,
): Shadow => ({
  boxShadow: [{ offsetX: 0, offsetY, blurRadius, color }],
  legacy,
});

export const shadows = {
  /** The long, soft lift used by raised cards. */
  acme: shadow(24, 60, "rgba(11,61,46,0.22)", {
    shadowColor: "#0b3d2e",
    shadowOffset: { width: 0, height: 24 },
    shadowOpacity: 0.22,
    shadowRadius: 30,
    elevation: 12,
  }),
  /** The gold CTA's glow. */
  goldGlow: shadow(10, 24, "rgba(200,162,74,0.30)", {
    shadowColor: "#c8a24a",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  }),
  /** The floating order bar, which glows harder than a button. */
  orderBar: shadow(14, 30, "rgba(200,162,74,0.35)", {
    shadowColor: "#c8a24a",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 15,
    elevation: 10,
  }),
  /**
   * The splash's gold mark.
   *
   * The one deliberate exception to "shadows are green-tinted, never harsh
   * black": this mark sits on the deep-green splash gradient, where a green
   * shadow is invisible. Lifted as-is from the approved design.
   */
  splashMark: shadow(18, 44, "rgba(0,0,0,0.40)", {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.4,
    shadowRadius: 22,
    elevation: 14,
  }),
  /** The selected delivery-address card. */
  addressSelected: shadow(8, 28, "rgba(11,61,46,0.10)", {
    shadowColor: "#0b3d2e",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 4,
  }),
} as const;
