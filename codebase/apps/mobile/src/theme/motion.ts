import { Easing } from "react-native";

/**
 * Motion: "short, smooth and quiet". Things fade and slide in over about half
 * a second; every button reacts with a tiny shrink or dip.
 *
 * The app honours the OS reduce-motion setting — see src/lib/use-reduce-motion.
 */
export const motion = {
  /** The signature Acme ease, carried over from the original design. */
  ease: Easing.bezier(0.2, 0.8, 0.2, 1),
  /** Entrances: the design's .5-.7s fade + slide. */
  entrance: 600,
  /** State transitions: the design's .15-.28s. */
  transition: 220,
  /** How long the splash dwells before advancing. */
  splashDwell: 2000,
  /** Press feedback. Under reduce motion the transform is dropped but a
   *  background tint remains, so "every tap responds" still holds. */
  press: { scale: 0.98, translateY: 1 },
} as const;
