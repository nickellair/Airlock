import { Pressable, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import type { OrderRevision } from "@app/contracts";
import { Text } from "@/components/ui";
import { BellIcon, MessageIcon } from "@/components/icons";
import {
  reductionFils,
  shortfallHeadline,
  supplyingLabel,
} from "@/lib/revision-copy";
import { colors, radii, space } from "@/theme";
import { formatAed } from "@/lib/format";

/**
 * The order's own account of what Acme could not supply.
 *
 * The same short-supply note as the takeover, in the order's colours. One
 * change described two ways would be two things to reconcile, so the wording
 * and the figures both come from lib/revision-copy.ts and the shape is
 * deliberately the same: ordered struck, supplying large, the money stating
 * its own arithmetic.
 *
 * Permanent and not dismissible, which is what lets the takeover be shown only
 * once. Nothing on the server records that a client read anything, so this has
 * to still be here the next time they look.
 *
 * The icon is not decoration. Colour alone must not signal status in this app,
 * and a tint the client cannot distinguish in greyscale would leave this
 * reading as an ordinary panel.
 */
export function OrderRevisionNotice({
  revision,
  reference,
  onContact = () => router.push("/account/contact"),
}: {
  revision: OrderRevision;
  reference: string;
  /**
   * Where Contact Acme goes. Pushed by default; the Acme Assistant replaces its
   * own modal instead, or Contact would open underneath it.
   */
  onContact?: () => void;
}) {
  return (
    <View style={styles.notice}>
      <View style={styles.heading}>
        <BellIcon size={14} color={colors.warn} />
        <Text variant="sectionTitle" color={colors.warn}>
          {shortfallHeadline(revision)}
        </Text>
      </View>

      <View style={styles.ledger}>
        <View style={styles.row}>
          <Text variant="micro" color={colors.muted} style={styles.item}>
            Item
          </Text>
          <Text variant="micro" color={colors.muted} style={styles.figure}>
            Ordered
          </Text>
          <Text variant="micro" color={colors.muted} style={styles.figure}>
            Supplying
          </Text>
        </View>

        {revision.lines.map((line) => (
          <View key={line.code} style={[styles.row, styles.itemRow]}>
            <View style={styles.item}>
              <Text variant="bodyStrong" color={colors.ink}>
                {line.name}
              </Text>
              <Text variant="micro" color={colors.muted}>
                {line.unit}
              </Text>
            </View>

            <Text
              variant="body"
              color={colors.muted}
              style={[styles.figure, styles.struck, styles.tabular]}
            >
              {line.quantityBefore}
            </Text>
            <Text
              variant="price"
              color={colors.ink}
              style={[styles.figure, styles.tabular]}
            >
              {supplyingLabel(line)}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.money}>
        <Text variant="micro" color={colors.muted}>
          New estimated total
        </Text>
        <View style={styles.totals}>
          <Text variant="price" color={colors.ink} style={styles.tabular}>
            {formatAed(revision.totalFilsAfter)}
          </Text>
          <Text
            variant="meta"
            color={colors.muted}
            style={[styles.struck, styles.tabular]}
          >
            {formatAed(revision.totalFilsBefore)}
          </Text>
        </View>
        <Text variant="metaStrong" color={colors.warn} style={styles.tabular}>
          {formatAed(reductionFils(revision))} less
        </Text>
      </View>

      <Text variant="micro" color={colors.muted}>
        Prices are unchanged. You are charged only for what Acme supplies.
      </Text>

      {/*
        One route onward, and it has to exist: a client holding a fact with no
        way to answer it is left worse off than before. Contact already carries
        call, WhatsApp and email with Acme's working hours.
      */}
      <Pressable
        style={styles.contact}
        accessibilityRole="button"
        accessibilityLabel={`Contact Acme about order ${reference}`}
        onPress={onContact}
      >
        <MessageIcon size={14} color={colors.green} />
        <Text variant="button" color={colors.green}>
          Contact Acme
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    backgroundColor: colors.tint.warn,
    borderRadius: radii.card,
    padding: space.lg,
    gap: space.md,
  },
  heading: { flexDirection: "row", alignItems: "center", gap: space.sm },
  ledger: { gap: space.sm },
  row: { flexDirection: "row", alignItems: "baseline", gap: space.sm },
  itemRow: { paddingTop: space.xs },
  item: { flex: 1, minWidth: 0 },
  figure: { width: 64, textAlign: "right" },
  struck: { textDecorationLine: "line-through" },
  tabular: { fontVariant: ["tabular-nums"] },
  money: { gap: 1 },
  totals: { flexDirection: "row", alignItems: "baseline", gap: space.sm },
  contact: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    backgroundColor: colors.card,
    borderRadius: radii.control,
    paddingVertical: 11,
  },
});
