import { StyleSheet } from "react-native";
import { colors, radii } from "@/theme";
import { PlusIcon } from "@/components/icons";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";
import { tapAdd } from "@/lib/haptics";

interface Props {
  onPress?: () => void;
}

/**
 * "+ ADD": a small gold-outlined button that turns into a stepper once added.
 *
 * One of exactly two places in the app that fire a haptic (the other is Place
 * order).
 */
export function AddButton({ onPress }: Props) {
  return (
    <PressableScale
      onPress={onPress}
      onHaptic={tapAdd}
      accessibilityRole="button"
      accessibilityLabel="Add to cart"
      style={styles.base}
    >
      <PlusIcon size={12} color={colors.green} />
      <Text variant="microStrong" color={colors.green} style={styles.label}>
        ADD
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 32,
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 13,
    borderRadius: radii.icon,
    borderWidth: 1,
    borderColor: colors.green,
    backgroundColor: colors.card,
  },
  label: { letterSpacing: 0.4 },
});
