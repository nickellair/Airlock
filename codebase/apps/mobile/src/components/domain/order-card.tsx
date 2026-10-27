import { StyleSheet, View } from "react-native";
import { Card, Divider, PressableScale, Text } from "@/components/ui";
import { StatusPill } from "./status-pill";
import { colors, space } from "@/theme";
import { formatAed, formatDate, itemCount } from "@/lib/format";
import type { OrderCardVM } from "@/lib/data";

interface Props {
  order: OrderCardVM;
  totalLines: number;
  onPress?: () => void;
}

/**
 * An order in the Orders list.
 *
 * NO TRACKING REFERENCES BLOCK. The prototype's order card renders a cream
 * panel carrying Picklist and Invoice numbers; decision D6 (agreed) removed
 * both "from the product: no fields, columns, imports or display". The
 * contract has no field for either, so this is the one place the prototype is
 * deliberately not followed.
 *
 * The preview is capped at three lines with a "+n more": enough to recognise
 * which order this is without the card becoming the order.
 */
export function OrderCard({ order, totalLines, onPress }: Props) {
  const hidden = totalLines - order.preview.length;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Order ${order.reference}, ${order.status}`}
    >
      <Card style={styles.card}>
        <View style={styles.head}>
          <View style={styles.headText}>
            <Text variant="bodyStrong">{order.reference}</Text>
            <Text variant="micro" color={colors.muted}>
              {formatDate(order.placedAt)} · {itemCount(order.itemCount)} ·{" "}
              {order.addressLabel}
            </Text>
          </View>
          <StatusPill status={order.status} />
        </View>

        <Divider variant="dashed" />

        <View style={styles.lines}>
          {order.preview.map((l) => (
            <Text
              key={l.name}
              variant="micro"
              color={colors.muted}
              numberOfLines={1}
            >
              {l.quantity} × {l.name}
            </Text>
          ))}
          {hidden > 0 ? (
            <Text variant="micro" color={colors.muted}>
              +{hidden} more
            </Text>
          ) : null}
        </View>

        <Divider />

        <View style={styles.foot}>
          <Text variant="micro" color={colors.muted}>
            Estimated total
          </Text>
          <Text variant="price" color={colors.green}>
            {formatAed(order.estimatedTotalFils)}
          </Text>
        </View>
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.md, gap: space.sm },
  head: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  headText: { flex: 1, minWidth: 0, gap: 1 },
  lines: { gap: 2 },
  foot: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
});
