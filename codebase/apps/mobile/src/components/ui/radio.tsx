import { StyleSheet, View } from "react-native";
import { colors, radii } from "@/theme";
import { CheckIcon } from "@/components/icons";

interface Props {
  selected: boolean;
}

/**
 * The radio used by the delivery-address list. Non-interactive: the whole card
 * is the touch target, which keeps it comfortably above 44pt.
 */
export function Radio({ selected }: Props) {
  return (
    <View style={[styles.base, selected ? styles.on : styles.off]}>
      {selected ? <CheckIcon size={12} color={colors.card} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    width: 20,
    height: 20,
    borderRadius: radii.pill,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  on: { backgroundColor: colors.green, borderColor: colors.green },
  off: { backgroundColor: "transparent", borderColor: colors.line },
});
