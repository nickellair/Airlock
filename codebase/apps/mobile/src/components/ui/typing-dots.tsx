import { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { colors, radii, space } from "@/theme";
import { useReduceMotion } from "@/lib/use-reduce-motion";

interface Props {
  /** What a screen reader says while the dots show. */
  label: string;
}

const DOTS = 3;
const STAGGER = 150;
const CYCLE = 900;

/**
 * Three dots that say a reply is on its way.
 *
 * From the prototype's TypingDots: each dot brightens and lifts in turn. With
 * reduce motion on they sit still, because the meaning is in their being
 * there, not in their moving.
 */
export function TypingDots({ label }: Props) {
  const reduced = useReduceMotion();
  // Created once. State rather than a ref, so render may read them.
  const [values] = useState(() =>
    Array.from({ length: DOTS }, () => new Animated.Value(0)),
  );

  useEffect(() => {
    if (reduced) return;

    const loops = values.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * STAGGER),
          Animated.timing(value, { toValue: 1, duration: CYCLE / 2, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0, duration: CYCLE / 2, useNativeDriver: true }),
          Animated.delay((DOTS - 1 - index) * STAGGER),
        ]),
      ),
    );

    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [reduced, values]);

  return (
    <View
      style={styles.bubble}
      accessible
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
    >
      {values.map((value, index) => (
        <Animated.View
          key={index}
          style={[
            styles.dot,
            reduced
              ? null
              : {
                  opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
                  transform: [
                    { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
                  ],
                },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    flexDirection: "row",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    borderRadius: radii.card,
    borderBottomLeftRadius: radii.badge,
    backgroundColor: colors.alpha.panelOnDark,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.onGreenFaint,
  },
});
