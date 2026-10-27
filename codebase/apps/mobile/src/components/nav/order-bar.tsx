import { useEffect, useState } from "react";
import { Animated, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router, usePathname } from "expo-router";
import { orderTotals } from "@app/contracts";
import { PressableScale, Text } from "@/components/ui";
import { ArrowRight } from "@/components/icons";
import {
  colors,
  gradients,
  motion,
  radii,
  shadows,
  space,
  TAB_BAR_HEIGHT,
} from "@/theme";
import { formatAed, itemCount } from "@/lib/format";
import { useReduceMotion } from "@/lib/use-reduce-motion";
import type { CartLine } from "@/lib/data";

/**
 * The floating gold bar above the tabs: "AED 1,843.80 · 12 items · View cart".
 *
 * Only on Shop, and only with something in the cart — the prototype gates it
 * the same way. On Cart itself it would duplicate the footer, and on Orders or
 * Account it would be an unrelated call to action.
 *
 * This is the one gold element allowed to coexist with a screen's primary
 * action, because Shop has no other: it IS the primary action once a basket
 * exists.
 */
export function OrderBar({ lines }: { lines: CartLine[] }) {
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();
  const pathname = usePathname();
  const [enter] = useState(() => new Animated.Value(0));

  const visible = pathname === "/shop" && lines.length > 0;

  useEffect(() => {
    if (!visible) return;

    if (reduced) {
      enter.setValue(1);
      return;
    }

    const animation = Animated.timing(enter, {
      toValue: 1,
      duration: motion.transition,
      easing: motion.ease,
      useNativeDriver: true,
    });

    animation.start();
    return () => animation.stop();
  }, [visible, reduced, enter]);

  if (!visible) return null;

  const totals = orderTotals(
    lines.map((l) => ({
      quantity: l.quantity,
      unitPriceFils: l.product.clientPriceFils,
    })),
  );
  const items = lines.reduce((n, l) => n + l.quantity, 0);

  return (
    <Animated.View
      style={[
        styles.host,
        { bottom: TAB_BAR_HEIGHT + insets.bottom + space.md },
        {
          opacity: enter,
          transform: [
            {
              translateY: enter.interpolate({
                inputRange: [0, 1],
                outputRange: [24, 0],
              }),
            },
          ],
        },
      ]}
    >
      <PressableScale
        onPress={() => router.push("/cart")}
        accessibilityRole="button"
        accessibilityLabel={`View cart, ${itemCount(items)}, ${formatAed(totals.totalFils)}`}
        style={styles.shadowHost}
      >
        <LinearGradient {...gradients.goldCta} style={styles.bar}>
          <Text variant="price" color={colors.onGold}>
            {formatAed(totals.totalFils)}
          </Text>
          <Text variant="meta" color={colors.onGold} style={styles.count}>
            · {itemCount(items)}
          </Text>
          <Text variant="button" color={colors.onGold} style={styles.cta}>
            View cart
          </Text>
          <ArrowRight size={15} color={colors.onGold} />
        </LinearGradient>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  host: { position: "absolute", left: space.md, right: space.md },
  // The glow sits on a wrapper: a boxShadow is clipped by the overflow the
  // gradient's own radius imposes.
  shadowHost: { boxShadow: shadows.orderBar.boxShadow, borderRadius: radii.card },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radii.card,
    paddingHorizontal: space.screen,
    paddingVertical: 11,
  },
  count: { opacity: 0.8 },
  cta: { marginLeft: "auto", marginRight: 5 },
});
