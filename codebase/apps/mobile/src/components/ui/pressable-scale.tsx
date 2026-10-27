import { useState } from "react";
import {
  Animated,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { motion } from "@/theme";
import { useReduceMotion } from "@/lib/use-reduce-motion";

interface Props extends Omit<PressableProps, "style"> {
  style?: StyleProp<ViewStyle>;
  /** Fires on press-in, before navigation, so the buzz feels immediate. */
  onHaptic?: () => void;
  children: React.ReactNode;
}

/**
 * The press feedback every interactive thing in this app uses.
 *
 * "Every button reacts to a press with a tiny shrink or dip", and the
 * look-and-feel checklist lists "Every button responds to a tap" as a
 * condition of done. So this is the default wrapper, not an enhancement.
 *
 * Under reduce motion the transform is dropped but the opacity dip stays: the
 * setting means less movement, not less feedback.
 *
 * Built on Animated rather than Reanimated deliberately — this is one spring
 * on one transform, and Reanimated would cost a babel plugin and a worklets
 * runtime for it.
 */
export function PressableScale({
  style,
  onHaptic,
  children,
  disabled,
  ...rest
}: Props) {
  const reduced = useReduceMotion();
  // NOTE: useState with a lazy initialiser, not useRef(...).current. An
  // Animated.Value must be created once, but reading `.current` during render is
  // what the react-hooks/refs rule (and the React Compiler) forbids. useState
  // gives the same create-once guarantee without touching a ref.
  const [progress] = useState(() => new Animated.Value(0));

  const animate = (to: number) => {
    Animated.timing(progress, {
      toValue: to,
      duration: motion.transition * 0.5,
      easing: motion.ease,
      useNativeDriver: true,
    }).start();
  };

  // RN 0.88 removed Animated.WithAnimatedObject. WithAnimatedValue is the
  // replacement and does the same job: it maps recursively, so an object type
  // comes back with each leaf widened to accept an Animated node.
  const animatedStyle: Animated.WithAnimatedValue<ViewStyle> = reduced
    ? {
        opacity: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 0.72],
        }),
      }
    : {
        opacity: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 0.92],
        }),
        transform: [
          {
            scale: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [1, motion.press.scale],
            }),
          },
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0, motion.press.translateY],
            }),
          },
        ],
      };

  return (
    <Pressable
      disabled={disabled}
      onPressIn={() => {
        if (disabled) return;
        animate(1);
        onHaptic?.();
      }}
      onPressOut={() => animate(0)}
      {...rest}
    >
      <Animated.View style={[style, disabled ? undefined : animatedStyle]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
