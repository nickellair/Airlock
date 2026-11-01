import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { GreenHeader, PressableScale, Text } from "@/components/ui";
import { ArrowLeft, LockIcon } from "@/components/icons";
import { AddressCard } from "@/components/domain/address-card";
import { useAddresses } from "@/lib/data/queries";
import { colors, radii, scrollBottomInset, space } from "@/theme";

/**
 * Delivery addresses, read-only.
 *
 * The cards are rendered WITHOUT a `selected` prop, which drops the radio and
 * the press behaviour entirely. That is the point: Acme adds, edits and removes
 * addresses, and a tappable card here would imply the client can too. The
 * notice says who to ask instead.
 */
export default function Addresses() {
  const { data: addresses = [] } = useAddresses();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <PressableScale
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          style={styles.back}
        >
          <ArrowLeft size={15} color={colors.onGreenMuted} />
          <Text variant="metaStrong" color={colors.onGreenMuted}>
            Profile
          </Text>
        </PressableScale>
        <Text variant="headerTitle" color={colors.card}>
          Delivery addresses
        </Text>
      </GreenHeader>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: scrollBottomInset(insets.bottom) },
        ]}
      >
        {addresses.map((address) => (
          <AddressCard key={address.id} address={address} />
        ))}

        <View style={styles.lock}>
          <LockIcon size={11} color={colors.muted} />
          <Text variant="micro" color={colors.muted} style={styles.lockText}>
            Managed by Acme. To add or change an address, please contact us.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    marginBottom: space.sm,
  },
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
  },
  lockText: { flex: 1 },
});
