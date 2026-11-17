import { StyleSheet, View } from "react-native";
import { MOV_FILS, shortfallToMinimumFils, type OrderTotals } from "@app/contracts";
import { Text } from "@/components/ui";
import { colors, radii, space } from "@/theme";
import { formatAed } from "@/lib/format";

/**
 * The minimum-order-value shortfall.
 *
 * Decision D4 introduced an MOV and the copy it asks for: "Add AED 45 more to
 * place your order". The figure is computed from the contract's own helper,
 * not written into the string. Both parts of D4 were settled on 13 Nov 2026:
 * one amount for every client, measured before VAT. The Cart screen, order
 * placement and the Acme Assistant all ask the same helper in @app/contracts.
 *
 * It sits directly above the disabled button it explains, because an error
 * message belongs next to its cause, not at the top of the screen.
 */
export function MovNotice({ totals }: { totals: OrderTotals }) {
  const shortfall = shortfallToMinimumFils(totals);
  if (shortfall <= 0) return null;

  return (
    <View style={styles.notice}>
      <Text variant="bodyStrong" color={colors.warn}>
        Add {formatAed(shortfall)} more to place your order
      </Text>
      <Text variant="micro" color={colors.warn}>
        Orders start at {formatAed(MOV_FILS)} before VAT.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    backgroundColor: colors.tint.warn,
    borderRadius: radii.control,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    gap: 2,
  },
});
