import { StyleSheet, View } from "react-native";
import { Card, Divider, PressableScale, Text } from "@/components/ui";
import { StatusPill } from "./status-pill";
import { BellIcon } from "@/components/icons";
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
 * panel carrying Picklist and Invoice numbers. Picklists were removed from
 * the product (9 Sep 2026 D6), and the shipment and invoice numbers Acme types
 * are Acme-internal and never reach the app (27 Nov 2026 D4). This is the one
 * place the prototype is deliberately not followed.
 *
 * The preview is capped at three lines with a "+n more": enough to recognise
 * which order this is without the card becoming the order.
 *
 * A revised order makes the CARD deviate rather than adding a second badge
 * beside the status pill. The card already carries one pill, and an element
 * only draws the eye while its neighbours are consistent with each other, so a
 * marker on top of a marker buys nothing. The gold edge and the line of text
 * together are one signal, and the text is there because an edge colour alone
 * would not survive greyscale or reach a screen reader.
 */
export function OrderCard({ order, totalLines, onPress }: Props) {
  const hidden = totalLines - order.preview.length;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        order.revised
          ? `Order ${order.reference}, ${order.status}, ${order.shortItems} items short`
          : `Order ${order.reference}, ${order.status}`
      }
    >
      <Card style={[styles.card, order.revised && styles.revised]}>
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

        {order.revised ? (
          <View style={styles.flag}>
            <BellIcon size={11} color={colors.warn} />
            <Text variant="metaStrong" color={colors.warn}>
              {order.shortItems === 1
                ? "1 item short"
                : `${order.shortItems} items short`}
            </Text>
          </View>
        ) : null}

        {order.soNumber ? (
          <Text variant="metaStrong" color={colors.ink}>
            SO number {order.soNumber}
          </Text>
        ) : null}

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
  /** The deviation. One card in the list differs; that is what gets noticed. */
  revised: { borderLeftWidth: 3, borderLeftColor: colors.warn },
  flag: { flexDirection: "row", alignItems: "center", gap: space.xs },
  head: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  headText: { flex: 1, minWidth: 0, gap: 1 },
  lines: { gap: 2 },
  foot: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
});
