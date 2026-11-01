import { useEffect, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { orderTotals } from "@app/contracts";
import { GoldButton, Text } from "@/components/ui";
import { CheckIcon, PhoneCallIcon } from "@/components/icons";
import { DEMO_CART } from "@/lib/data";
import { usesApi } from "@/lib/config";
import { useAddresses, useOrder } from "@/lib/data/queries";
import { colors, gradients, motion, radii, space } from "@/theme";
import { formatAed } from "@/lib/format";
import { useReduceMotion } from "@/lib/use-reduce-motion";

/**
 * Order placed — the celebration moment.
 *
 * This screen carries more weight than its size suggests. A flow is
 * remembered by its most intense moment and its last, and for ordering this is
 * both: the payoff and the end. So it gets the one piece of genuine delight in
 * the app — a check mark that overshoots very slightly as it lands — and it
 * ends on a warm confirmation with one clear next step rather than dropping
 * the client on a status page.
 *
 * The reference is the largest thing on screen, in Playfair, widely tracked:
 * it is "large, easy to read out over the phone", which is exactly what a chef
 * does with it when they call Acme.
 *
 * COPY COMES FROM THE SPEC, NOT THE PROTOTYPE. The prototype says "Request
 * Received"; the spec says "Order placed" / "Thanks, we've got your order."
 * The product pages govern wording, the prototype governs the visuals.
 */
export default function OrderPlaced() {
  // The reference the server gave this order. Absent under the demo, which
  // places nothing, so the screen keeps the one the design was drawn with.
  const { reference } = useLocalSearchParams<{ reference?: string }>();
  const insets = useSafeAreaInsets();
  const reduced = useReduceMotion();

  const [check] = useState(() => new Animated.Value(0));
  const [copy] = useState(() => new Animated.Value(0));

  /**
   * The order that was just placed, read back by its reference.
   *
   * Not the cart: the cart was cleared on success, and in any case the server
   * priced the order from the client's approved range, so its numbers are the
   * ones worth showing. Under the demo there is no reference and no order, so
   * this falls back to the basket the design was drawn with.
   *
   * Against the API it falls back to nothing instead, and the total appears a
   * beat after the reference does. Progressive reveal of a secondary fact,
   * which the label holds the row height for, beats a placeholder that is
   * really another order's total on the one screen whose figure gets read out
   * over the phone.
   */
  const { data: placed } = useOrder(reference ?? "");
  const { data: addresses = [] } = useAddresses();

  const lines =
    placed?.lines ??
    (usesApi
      ? undefined
      : DEMO_CART.map((l) => ({
          quantity: l.quantity,
          unitPriceFils: l.product.clientPriceFils,
        })));
  const totals = lines ? orderTotals(lines) : undefined;

  useEffect(() => {
    if (reduced) {
      check.setValue(1);
      copy.setValue(1);
      return;
    }

    const animation = Animated.sequence([
      // The one overshoot in the app. Everything else lands flat; this is the
      // moment that is allowed to feel pleased with itself.
      Animated.timing(check, {
        toValue: 1,
        duration: 420,
        easing: motion.ease,
        useNativeDriver: true,
      }),
      Animated.timing(copy, {
        toValue: 1,
        duration: motion.transition,
        easing: motion.ease,
        useNativeDriver: true,
      }),
    ]);

    animation.start();
    return () => animation.stop();
  }, [reduced, check, copy]);

  return (
    <LinearGradient {...gradients.success} style={styles.screen}>
      <View style={[styles.body, { paddingTop: insets.top + space.xl }]}>
        <Animated.View
          style={[
            styles.check,
            {
              opacity: check,
              transform: [
                {
                  scale: check.interpolate({
                    inputRange: [0, 0.7, 1],
                    outputRange: [0.5, 1.08, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <CheckIcon size={38} color={colors.gold} />
        </Animated.View>

        <Animated.View style={[styles.copy, { opacity: copy }]}>
          <Text variant="display" color={colors.card} style={styles.centre}>
            Order placed
          </Text>
          <Text variant="body" color={colors.onGreenBody} style={styles.centre}>
            Thanks, we&apos;ve got your order.
          </Text>

          <View style={styles.reference}>
            <Text variant="eyebrow" color={colors.goldSoft}>
              Your reference
            </Text>
            <Text variant="reference" color={colors.card}>
              {reference ?? "AC-841205"}
            </Text>
          </View>

          <View style={styles.facts}>
            <Fact
              label="Delivery address"
              value={placed?.address.label ?? addresses[0]?.label ?? ""}
            />
            <Fact
              label="Estimated total"
              value={totals ? formatAed(totals.totalFils) : ""}
            />
          </View>

          <View style={styles.callout}>
            <PhoneCallIcon size={13} color={colors.goldSoft} />
            <Text variant="micro" color={colors.onGreenBody} style={styles.calloutText}>
              Acme will confirm stock and your delivery slot by phone.
            </Text>
          </View>
        </Animated.View>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.xl }]}>
        <GoldButton label="View my orders" onPress={() => router.replace("/orders")} />
      </View>
    </LinearGradient>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text variant="micro" color={colors.onGreenFooter}>
        {label}
      </Text>
      <Text variant="bodyStrong" color={colors.card}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
  },
  check: {
    width: 80,
    height: 80,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.gold,
    backgroundColor: colors.alpha.goldWash,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.xl,
  },
  copy: { alignItems: "center", alignSelf: "stretch", gap: 6 },
  centre: { textAlign: "center" },
  reference: {
    alignItems: "center",
    gap: 4,
    alignSelf: "stretch",
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.alpha.goldBorder,
    backgroundColor: colors.alpha.panelOnDark,
    paddingVertical: space.lg,
    marginTop: space.lg,
  },
  facts: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignSelf: "stretch",
    marginTop: space.lg,
  },
  fact: { gap: 2 },
  callout: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: space.lg,
  },
  calloutText: { flex: 1 },
  footer: { paddingHorizontal: space.xl },
});
