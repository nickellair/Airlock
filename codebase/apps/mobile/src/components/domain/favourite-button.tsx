import { memo, useEffect, useState } from "react";
import { Animated, StyleSheet } from "react-native";
import { HeartIcon } from "@/components/icons";
import { PressableScale } from "@/components/ui";
import { useReduceMotion } from "@/lib/use-reduce-motion";
import { colors, motion, radii } from "@/theme";

interface Props {
  productId: string;
  name: string;
  favourite: boolean;
  onToggle: (productId: string) => void;
}

/**
 * The heart on a product's photo.
 *
 * On the photo rather than in the row's own column, because a phone 360
 * points wide has no width left beside the stepper, and the photo has no
 * action of its own to collide with. The pressable covers the photo's top
 * right 44 points, the minimum comfortable target, while the visible badge
 * stays small in that corner. Android ignores touches outside a parent's
 * bounds, so a hitSlop reaching past the photo would not have worked.
 *
 * Saving fills the heart gold and pops it once. The pop answers the tap; it
 * is skipped under reduce motion, where the fill alone carries the change.
 * Unsaving does not pop: taking something away is not an event to celebrate.
 */
export const FavouriteButton = memo(function FavouriteButton({
  productId,
  name,
  favourite,
  onToggle,
}: Props) {
  const reduced = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [previous, setPrevious] = useState(favourite);
  // How many times this heart has been saved while on screen. Counted rather
  // than flagged: a flag set while rendering is gone again by the render
  // React commits, so the effect below would never see it.
  const [saves, setSaves] = useState(0);

  if (favourite !== previous) {
    setPrevious(favourite);
    if (favourite) setSaves((count) => count + 1);
  }

  useEffect(() => {
    // Zero on first render, so a row that arrives already saved does not pop.
    if (saves === 0 || reduced) return;

    Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.25,
        duration: motion.transition * 0.4,
        easing: motion.ease,
        useNativeDriver: true,
      }),
      Animated.spring(scale, { toValue: 1, friction: 4, useNativeDriver: true }),
    ]).start();
  }, [saves, reduced, scale]);

  return (
    <PressableScale
      onPress={() => onToggle(productId)}
      accessibilityRole="button"
      accessibilityState={{ selected: favourite }}
      accessibilityLabel={
        favourite ? `Remove ${name} from favourites` : `Add ${name} to favourites`
      }
      style={styles.target}
    >
      <Animated.View style={[styles.badge, { transform: [{ scale }] }]}>
        <HeartIcon
          size={13}
          filled={favourite}
          color={favourite ? colors.goldDk : colors.muted}
        />
      </Animated.View>
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  target: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 44,
    height: 44,
    alignItems: "flex-end",
  },
  badge: {
    margin: 3,
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
});
