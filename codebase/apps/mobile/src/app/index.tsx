import { useEffect, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Text } from "@/components/ui";
import {
  colors,
  gradients,
  motion,
  radials,
  radii,
  shadows,
  space,
} from "@/theme";
import { useReduceMotion } from "@/lib/use-reduce-motion";
import { readToken } from "@/lib/auth/session";

/**
 * Splash. Port of prototype/src/components/mobile/Splash.tsx.
 *
 * Gold Acme mark, the wordmark, "Food Group · Dubai", and a short loading
 * animation; advances to Sign in after ~2s or on tap. The prototype's 2600ms
 * included time for its own page-level entrance, so this uses the spec's ~2s.
 *
 * Long-press the mark to reach the dev states index.
 */
export default function Splash() {
  const reduced = useReduceMotion();

  // See the note in pressable-scale.tsx on why these are useState, not useRef.
  const [glow] = useState(() => new Animated.Value(0));
  const [ring] = useState(() => new Animated.Value(0));
  const [mark] = useState(() => new Animated.Value(0));
  const [copy] = useState(() => new Animated.Value(0));
  const [loader] = useState(() => new Animated.Value(0));

  /**
   * Where to go after the splash, which until now was always Sign in.
   *
   * That meant a client with a live 90-day session signed in again on every
   * launch, entering a code Acme had to email them, to reach an app that already
   * had their token in secure storage. The token is the only question worth
   * asking here: whether it is still good is the API's to answer, and
   * `requireSession` on the other side already bounces a dead one.
   *
   * The dwell is kept. It is the splash's job and the design asks for it; this
   * only decides where it lands.
   */
  useEffect(() => {
    let cancelled = false;

    const timer = setTimeout(() => {
      void (async () => {
        const token = await readToken();
        if (!cancelled) router.replace(token ? "/shop" : "/sign-in");
      })();
    }, motion.splashDwell);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (reduced) {
      mark.setValue(1);
      copy.setValue(1);
      return;
    }

    // The mark lands, then the copy follows it up.
    const entrance = Animated.stagger(140, [
      Animated.timing(mark, {
        toValue: 1,
        duration: motion.entrance,
        easing: motion.ease,
        useNativeDriver: true,
      }),
      Animated.timing(copy, {
        toValue: 1,
        duration: motion.entrance,
        easing: motion.ease,
        useNativeDriver: true,
      }),
    ]);

    // The breathing gold bloom behind the mark.
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 1800,
          easing: motion.ease,
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0,
          duration: 1800,
          easing: motion.ease,
          useNativeDriver: true,
        }),
      ]),
    );

    const pulse = Animated.loop(
      Animated.timing(ring, {
        toValue: 1,
        duration: 2400,
        easing: motion.ease,
        useNativeDriver: true,
      }),
    );

    // An indeterminate bar. translateX in POINTS — React Native does not
    // support percentages inside a transform.
    const sweep = Animated.loop(
      Animated.timing(loader, {
        toValue: 1,
        duration: 1400,
        easing: motion.ease,
        useNativeDriver: true,
      }),
    );

    entrance.start();
    breathe.start();
    pulse.start();
    sweep.start();

    return () => {
      entrance.stop();
      breathe.stop();
      pulse.stop();
      sweep.stop();
    };
  }, [reduced, mark, copy, glow, ring, loader]);

  return (
    <Pressable
      style={styles.screen}
      onPress={() => router.replace("/sign-in")}
      // Development only, like the Account row that leads to the same place.
      // This one was missed, so a release build opened the screen-state index
      // on a long press of the mark, and `scheme: "airlock"` made it
      // reachable by deep link besides.
      onLongPress={__DEV__ ? () => router.push("/dev") : undefined}
      accessibilityRole="button"
      accessibilityLabel="airlock. Tap to continue."
    >
      <LinearGradient {...gradients.splash} style={styles.fill}>
        {!reduced && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.glow,
                {
                  opacity: glow.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.5, 1],
                  }),
                  transform: [
                    {
                      scale: glow.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.9, 1.12],
                      }),
                    },
                  ],
                },
              ]}
            />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.ring,
                {
                  opacity: ring.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.9, 0],
                  }),
                  transform: [
                    {
                      scale: ring.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.7, 1.9],
                      }),
                    },
                  ],
                },
              ]}
            />
          </>
        )}

        <Animated.View
          style={[
            styles.mark,
            {
              opacity: mark,
              transform: [
                {
                  scale: mark.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.6, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <LinearGradient {...gradients.goldCta} style={styles.markFill}>
            <Text variant="monogram" color={colors.onGold}>
              Acme
            </Text>
          </LinearGradient>
        </Animated.View>

        <Animated.View style={[styles.copy, { opacity: copy }]}>
          <Text variant="display" color={colors.card}>
            airlock
          </Text>
          <Text variant="eyebrow" color={colors.goldSoft} style={styles.sub}>
            Food Group · Dubai
          </Text>
        </Animated.View>

        <View style={styles.loaderTrack}>
          {!reduced && (
            <Animated.View
              style={[
                styles.loaderBar,
                {
                  transform: [
                    {
                      translateX: loader.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-48, 154],
                      }),
                    },
                  ],
                },
              ]}
            />
          )}
        </View>

        <Text
          variant="micro"
          color={colors.onGreenFooter}
          style={styles.tagline}
        >
          Your trusted partner for frozen &amp; chilled
        </Text>
      </LinearGradient>
    </Pressable>
  );
}

const GLOW = 360;
const RING = 140;

const styles = StyleSheet.create({
  /**
   * The Pressable fills, and nothing else.
   *
   * It used to share `fill` with the gradient inside it, which carries
   * `alignItems: "center"`. On the cross axis that centres a child at its own
   * measured width rather than stretching it, so `flex: 1` sized the gradient
   * vertically while its width collapsed to the widest thing in it, the
   * wordmark. The result was a green column down the middle of the screen
   * with the cream page background either side of it. Centring belongs on the
   * gradient, which is what is doing the centring; the Pressable just fills.
   */
  screen: { flex: 1 },
  fill: { flex: 1, alignItems: "center", justifyContent: "center" },
  glow: {
    position: "absolute",
    width: GLOW,
    height: GLOW,
    borderRadius: GLOW / 2,
    experimental_backgroundImage: radials.splashGlow,
  },
  ring: {
    position: "absolute",
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 1,
    borderColor: colors.alpha.goldBorder,
  },
  mark: { boxShadow: shadows.splashMark.boxShadow },
  markFill: {
    width: 96,
    height: 96,
    borderRadius: radii.acmeMark,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { alignItems: "center", marginTop: space.xl },
  sub: { marginTop: space.sm },
  loaderTrack: {
    position: "absolute",
    bottom: 64,
    width: 120,
    height: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.alpha.hairlineOnGreen,
    overflow: "hidden",
  },
  loaderBar: {
    width: 48,
    height: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.gold,
  },
  tagline: { position: "absolute", bottom: 32 },
});
