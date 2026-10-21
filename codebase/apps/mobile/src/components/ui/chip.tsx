import { StyleSheet } from "react-native";
import { colors, radii } from "@/theme";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

/**
 * A category chip: "Pill shape; white normally, green when selected."
 * Used in the Shop's sticky filter row.
 */
export function Chip({ label, selected = false, onPress }: Props) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.base, selected ? styles.on : styles.off]}
    >
      <Text
        variant="metaStrong"
        color={selected ? colors.card : colors.muted}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
    justifyContent: "center",
  },
  on: { backgroundColor: colors.green, borderColor: colors.green },
  off: { backgroundColor: colors.card, borderColor: colors.line },
});
