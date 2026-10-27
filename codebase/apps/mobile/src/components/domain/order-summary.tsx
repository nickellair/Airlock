import { StyleSheet, View } from "react-native";
import { VAT_RATE, type OrderTotals } from "@app/contracts";
import { Card, Divider, Text } from "@/components/ui";
import { colors, space } from "@/theme";
import { formatAed } from "@/lib/format";

/**
 * Subtotal, VAT and the estimated total.
 *
 * Always "estimated", never "total": Acme's invoice is the final bill, and the
 * spec insists on the word everywhere this appears.
 *
 * The three numbers come from ONE orderTotals() call made by the caller, so
 * the cart, the order detail and the API cannot disagree by a few fils — VAT
 * is computed once on the subtotal, never per line.
 *
 * The percentage is derived from VAT_RATE rather than typed as "5%", so the
 * day the UAE rate changes this follows the contract.
 */
export function OrderSummary({ totals }: { totals: OrderTotals }) {
  return (
    <Card style={styles.card}>
      <Row label="Subtotal" value={formatAed(totals.subtotalFils)} />
      <Row
        label={`VAT (${Math.round(VAT_RATE * 100)}%)`}
        value={formatAed(totals.vatFils)}
      />
      <Divider variant="dashed" style={styles.rule} />
      <View style={styles.total}>
        <Text variant="bodyStrong">Estimated total</Text>
        <Text variant="price" color={colors.green}>
          {formatAed(totals.totalFils)}
        </Text>
      </View>
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text variant="body" color={colors.muted}>
        {label}
      </Text>
      <Text variant="bodyStrong">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.screen, gap: space.sm },
  row: { flexDirection: "row", justifyContent: "space-between" },
  rule: { marginVertical: 2 },
  total: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
});
