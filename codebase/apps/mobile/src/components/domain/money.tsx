import { StyleSheet, View } from "react-native";
import { Text } from "@/components/ui";
import { colors } from "@/theme";
import { formatAed } from "@/lib/format";

interface Props {
  fils: number;
  /** The ordering unit, rendered quieter after the price. */
  unit?: string;
  color?: string;
}

/**
 * A price.
 *
 * Every price in the app goes through here, which is what guarantees the
 * spec's formatting rule holds everywhere: "AED 1,843.80", never "1843.8".
 *
 * Note what this deliberately is NOT: a TextInput, a Pressable, or anything
 * with a strikethrough. "Prices never look editable: no input boxes, no
 * strike-through deals" — the price is set by Acme and the client cannot
 * negotiate it in the app, so it must not even hint at being interactive.
 */
export function Money({ fils, unit, color = colors.green }: Props) {
  return (
    <View style={styles.row}>
      <Text variant="price" color={color}>
        {formatAed(fils)}
      </Text>
      {unit ? (
        <Text variant="micro" color={colors.muted} style={styles.unit}>
          / {unit}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  unit: { marginBottom: 1 },
});
