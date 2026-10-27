import { StyleSheet, View } from "react-native";
import { IconTile, PressableScale, Text } from "@/components/ui";
import { ChevronRight, MapPinIcon } from "@/components/icons";
import { colors, radii, space } from "@/theme";
import type { Address } from "@app/contracts";

interface Props {
  address?: Address;
  onPress?: () => void;
}

/**
 * "Deliver to" — one component, two states.
 *
 * Chosen rather than two components because the unset state is not an error:
 * it is the same row, before a choice. Error copy belongs near its source and
 * has to say what to do next, so the unset variant carries both the action
 * ("Select delivery address") and the consequence ("Required before you can
 * place this order") instead of leaving the disabled button to explain itself
 * from the bottom of the screen.
 *
 * The word is "address", not "branch" — the terminology was standardised
 * across the API, the contracts and the admin panel on 26 Oct 2026.
 */
export function DeliverToRow({ address, onPress }: Props) {
  const chosen = Boolean(address);

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        address
          ? `Deliver to ${address.label}, ${address.area}. Tap to change.`
          : "Select a delivery address"
      }
      style={[styles.row, chosen ? styles.rowSet : styles.rowUnset]}
    >
      <IconTile
        size={32}
        background={chosen ? colors.card : colors.tint.warn}
        radius={radii.icon}
      >
        <MapPinIcon size={15} color={chosen ? colors.green : colors.warn} />
      </IconTile>

      <View style={styles.body}>
        <Text variant="label" color={chosen ? colors.muted : colors.warn}>
          Deliver to
        </Text>

        {address ? (
          <>
            <Text variant="cardTitle" numberOfLines={1}>
              {address.label}
            </Text>
            <Text variant="micro" color={colors.muted} numberOfLines={1}>
              {address.area}
            </Text>
          </>
        ) : (
          <>
            <Text variant="cardTitle" color={colors.warn}>
              Select delivery address
            </Text>
            <Text variant="micro" color={colors.warn}>
              Required before you can place this order.
            </Text>
          </>
        )}
      </View>

      <ChevronRight size={18} color={chosen ? colors.muted : colors.warn} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: space.md,
  },
  rowSet: { backgroundColor: colors.cream, borderColor: colors.line },
  rowUnset: {
    backgroundColor: colors.tint.addressWarn,
    borderColor: colors.warn,
  },
  body: { flex: 1, minWidth: 0, gap: 1 },
});
