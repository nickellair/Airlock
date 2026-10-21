/**
 * Gradients, lifted literally from the approved design.
 *
 * MAPPING A CSS ANGLE TO expo-linear-gradient. CSS `Ndeg` points up at 0 and
 * measures clockwise; RN's start/end live in a unit square with y pointing
 * down. So:
 *
 *   dx = sin(N deg)      dy = -cos(N deg)
 *   start = { x: 0.5 - dx/2, y: 0.5 - dy/2 }
 *   end   = { x: 0.5 + dx/2, y: 0.5 + dy/2 }
 *
 * 160deg -> start {0.33, 0.03}, end {0.67, 0.97}
 * 135deg -> start {0, 0},       end {1, 1}        (corner to corner)
 */
const ANGLE_160 = {
  start: { x: 0.33, y: 0.03 },
  end: { x: 0.67, y: 0.97 },
} as const;

const ANGLE_135 = {
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
} as const;

export const gradients = {
  /** Splash: linear-gradient(160deg,#0c4634 0%,#0b3d2e 55%,#072318 100%) */
  splash: {
    colors: ["#0c4634", "#0b3d2e", "#072318"] as const,
    locations: [0, 0.55, 1] as const,
    ...ANGLE_160,
  },
  /** Sign in: linear-gradient(160deg,#0b3d2e 0%,#0f4f3b 60%,#0a3527 100%) */
  signIn: {
    colors: ["#0b3d2e", "#0f4f3b", "#0a3527"] as const,
    locations: [0, 0.6, 1] as const,
    ...ANGLE_160,
  },
  /** Order placed: linear-gradient(160deg,#0b3d2e,#0a3527) */
  success: {
    colors: ["#0b3d2e", "#0a3527"] as const,
    ...ANGLE_160,
  },
  /** The one primary CTA. Dark ink on gold, never white. */
  goldCta: {
    colors: ["#c8a24a", "#b08a35"] as const,
    ...ANGLE_135,
  },
  /** Secondary emphasis: the assistant card, the profile card. */
  greenCta: {
    colors: ["#0b3d2e", "#0f4f3b"] as const,
    ...ANGLE_135,
  },
} as const;

/**
 * The two radial gradients.
 *
 * expo-linear-gradient has no radial mode — its own SDK 57 doc points at the
 * style prop instead. On React Native 0.86 that prop is still prefixed:
 * `experimental_backgroundImage`. reactnative.dev documents the unprefixed
 * `backgroundImage`, which is 0.88. When RN is upgraded, grep for
 * `experimental_` — there are exactly two call sites (ui/thumb.tsx and the
 * splash glow).
 */
export const radials = {
  /** Behind a product photo, so a cut-out PNG sits on a soft dome. */
  thumb:
    "radial-gradient(circle at 50% 34%, #ffffff 0%, #ffffff 46%, #f0ece2 100%)",
  /** The category tile's flatter dome. */
  tile: "radial-gradient(circle at 50% 36%, #ffffff 0%, #f4f1e8 100%)",
  /** The splash's breathing gold bloom. */
  splashGlow:
    "radial-gradient(circle, rgba(200,162,74,0.22) 0%, transparent 65%)",
} as const;
