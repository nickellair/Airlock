import { StyleSheet } from "react-native";
import { Card, PressableScale, Text } from "@/components/ui";
import { colors, space } from "@/theme";
import { itemCount } from "@/lib/format";

interface Props {
  name: string;
  count: number;
  selected?: boolean;
  onPress?: () => void;
}

/**
 * One division on the "Shop by division" row.
 *
 * Required by the spec and absent from the approved prototype, whose Shop goes
 * straight to categories — so this is designed fresh in Acme's vocabulary: a
 * white card, a serif name, the count beneath, green when chosen.
 *
 * The row is built from the divisions that exist in the client's own data, not
 * a hardcoded list: divisionSchema became free text precisely so Acme can add
 * one without a deploy, and the spec independently says to show "only the
 * divisions the client has products in".
 *
 * Each card is as wide as its name, not a share of the row. With Acme Pantry gone
 * a client often has a single division, and a card stretched across the
 * screen read as a banner rather than a filter.
 */
export function DivisionCard({ name, count, selected = false, onPress }: Props) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${name}, ${itemCount(count)}`}
      style={styles.wrap}
    >
      <Card style={[styles.card, selected && styles.cardOn]}>
        <Text
          variant="cardTitle"
          color={selected ? colors.card : colors.ink}
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text
          variant="micro"
          color={selected ? colors.goldSoft : colors.muted}
        >
          {itemCount(count)}
        </Text>
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { flexShrink: 1 },
  card: { paddingHorizontal: space.md, paddingVertical: 11, gap: 2 },
  cardOn: { backgroundColor: colors.green, borderColor: colors.green },
});
