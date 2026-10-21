import { useEffect, useState } from "react";
import { Animated, type StyleProp, type ViewStyle } from "react-native";
import { motion } from "@/theme";
import { useReduceMotion } from "@/lib/use-reduce-motion";

interface Props {
  children: React.ReactNode;
  /** Stagger, in ms. Capped by callers so a long list never crawls. */
  delay?: number;
  /** How far it rises. */
  offset?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * The design's entrance: "things fade and slide in (about half a second)".
 *
 * Under reduce motion this renders the final values immediately — no animation
 * at all, rather than a faster one.
 */
export function Entrance({ children, delay = 0, offset = 8, style }: Props) {
  const reduced = useReduceMotion();
// NOTE: useState with a lazy initialiser, not useRef(...).current. An
// Animated.Value must be created once, but reading `.current` during render is
// what the react-hooks/refs rule (and the React Compiler) forbids. useState
// gives the same create-once guarantee without touching a ref.
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }

    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: motion.transition,
      delay,
      easing: motion.ease,
      useNativeDriver: true,
    });

    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [offset, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
