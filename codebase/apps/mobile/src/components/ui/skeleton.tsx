import { useEffect, useState } from "react";
import { Animated, StyleSheet, type DimensionValue } from "react-native";
import { colors, radii, motion } from "@/theme";
import { useReduceMotion } from "@/lib/use-reduce-motion";

interface Props {
  width?: DimensionValue;
  height?: number;
  radius?: number;
}

/**
 * A grey placeholder shape.
 *
 * "Show grey placeholder shapes while loading, never a blank screen." These
 * are laid out in the final content's geometry, so the screen does not jump
 * when real data arrives.
 *
 * The shimmer is a slow opacity pulse rather than a moving gradient: it needs
 * no extra dependency and reads as calm rather than busy. Static under reduce
 * motion.
 */
export function Skeleton({
  width = "100%",
  height = 12,
  radius = radii.icon,
}: Props) {
  const reduced = useReduceMotion();
// NOTE: useState with a lazy initialiser, not useRef(...).current. An
// Animated.Value must be created once, but reading `.current` during render is
// what the react-hooks/refs rule (and the React Compiler) forbids. useState
// gives the same create-once guarantee without touching a ref.
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: motion.ease,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 700,
          easing: motion.ease,
          useNativeDriver: true,
        }),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [pulse, reduced]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.base,
        { width, height, borderRadius: radius },
        reduced
          ? { opacity: 0.6 }
          : {
              opacity: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: [0.45, 0.8],
              }),
            },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.line },
});
