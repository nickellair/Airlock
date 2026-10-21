import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, radii, space, motion, TAB_BAR_HEIGHT } from "@/theme";
import { useReduceMotion } from "@/lib/use-reduce-motion";
import { Text } from "./text";

type Show = (message: string) => void;

const ToastContext = createContext<Show>(() => {});

/** Anything that needs to say one short thing without taking over the screen. */
export function useToast(): Show {
  return useContext(ToastContext);
}

/**
 * A bottom-centre toast, mounted once in the root layout.
 *
 * The prototype wrote a Toast component but never mounted it, so its
 * showToast() calls produced nothing visible. Mounting it here is what makes
 * that copy real.
 */
export function ToastHost({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const [message, setMessage] = useState<string | null>(null);
// NOTE: useState with a lazy initialiser, not useRef(...).current. An
// Animated.Value must be created once, but reading `.current` during render is
// what the react-hooks/refs rule (and the React Compiler) forbids. useState
// gives the same create-once guarantee without touching a ref.
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback<Show>(
    (next) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(next);

      Animated.timing(opacity, {
        toValue: 1,
        duration: reduced ? 0 : motion.transition,
        easing: motion.ease,
        useNativeDriver: true,
      }).start();

      timer.current = setTimeout(() => {
        Animated.timing(opacity, {
          toValue: 0,
          duration: reduced ? 0 : motion.transition,
          easing: motion.ease,
          useNativeDriver: true,
        }).start(() => setMessage(null));
      }, 2200);
    },
    [opacity, reduced],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.host,
            { opacity, bottom: TAB_BAR_HEIGHT + insets.bottom + space.lg },
          ]}
        >
          <View style={styles.toast}>
            <Text variant="metaStrong" color={colors.card}>
              {message}
            </Text>
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  toast: {
    backgroundColor: colors.greenDeep,
    borderRadius: radii.pill,
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    maxWidth: "88%",
  },
});
