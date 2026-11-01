import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { GoldButton, GreenHeader, PressableScale, Text } from "@/components/ui";
import { ArrowLeft, LockIcon } from "@/components/icons";
import { AddressCard } from "@/components/domain/address-card";
import { useAddresses } from "@/lib/data/queries";
import { colors, radii, space } from "@/theme";
import { useScreenState } from "@/lib/use-screen-state";

const STATES = ["none-selected", "selected"] as const;

/**
 * Choose a delivery address.
 *
 * A pushed route rather than a modal: the approved design slides it in from
 * the right and gives it its own full-bleed green header with a "Cart" link
 * back, which an iOS modal's card presentation would gutter at the top.
 *
 * It sits at the ROOT of the stack, not inside the tabs, so it covers the tab
 * bar the way the prototype's z-50 overlay does — picking an address is a step
 * in placing this order, not a fifth destination.
 */
export default function ChooseAddress() {
  const state = useScreenState(STATES, "selected");
  const { data: addresses = [] } = useAddresses();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState<string | undefined>(
    state === "selected" ? addresses[0]?.id : undefined,
  );

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <PressableScale
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back to cart"
          style={styles.back}
        >
          <ArrowLeft size={15} color={colors.onGreenMuted} />
          <Text variant="metaStrong" color={colors.onGreenMuted}>
            Cart
          </Text>
        </PressableScale>

        <Text variant="eyebrow" color={colors.goldSoft} style={styles.eyebrow}>
          Delivery
        </Text>
        <Text variant="headerTitle" color={colors.card}>
          Select address
        </Text>
        <Text variant="micro" color={colors.onGreenBody} style={styles.lead}>
          This order will be delivered to the address you choose.
        </Text>
      </GreenHeader>

      <ScrollView contentContainerStyle={styles.body}>
        {addresses.map((address) => (
          <AddressCard
            key={address.id}
            address={address}
            selected={chosen === address.id}
            onPress={() => setChosen(address.id)}
          />
        ))}

        <View style={styles.lock}>
          <LockIcon size={11} color={colors.muted} />
          <Text variant="micro" color={colors.muted} style={styles.lockText}>
            Need a new delivery point? Contact your Acme account manager. Addresses are
            managed by Acme.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
        <GoldButton
          label="Confirm delivery address"
          disabled={!chosen}
          onPress={() => router.back()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    marginBottom: space.sm,
  },
  eyebrow: { marginBottom: 2 },
  lead: { marginTop: 3 },
  body: { padding: space.screen, gap: space.md },
  lock: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: colors.cream,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.md,
    marginTop: space.xs,
  },
  lockText: { flex: 1 },
  footer: {
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
});
