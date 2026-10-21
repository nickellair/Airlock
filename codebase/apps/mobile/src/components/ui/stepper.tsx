import { StyleSheet, View } from "react-native";
import { colors, radii, hitSlopFor } from "@/theme";
import { MinusIcon, PlusIcon } from "@/components/icons";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";

interface Props {
  quantity: number;
  onIncrease?: () => void;
  onDecrease?: () => void;
}

/**
 * The quantity stepper a + ADD button turns into.
 *
 * Green fill with white glyphs, 32px tall, radius 10 — from the approved
 * design. The arrows are visually small, so each gets a hitSlop bringing its
 * touch area up to 44pt: this is used in busy kitchens, sometimes with gloves.
 */
export function Stepper({ quantity, onIncrease, onDecrease }: Props) {
  return (
    <View style={styles.base}>
      <PressableScale
        onPress={onDecrease}
        hitSlop={hitSlopFor(28)}
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        style={styles.arm}
      >
        <MinusIcon size={14} color={colors.card} />
      </PressableScale>

      <Text variant="metaStrong" color={colors.card} style={styles.value}>
        {quantity}
      </Text>

      <PressableScale
        onPress={onIncrease}
        hitSlop={hitSlopFor(28)}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        style={styles.arm}
      >
        <PlusIcon size={14} color={colors.card} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-end",
    height: 32,
    borderRadius: radii.icon,
    backgroundColor: colors.green,
    overflow: "hidden",
  },
  arm: { width: 28, height: 32, alignItems: "center", justifyContent: "center" },
  value: { minWidth: 16, textAlign: "center" },
});
