import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { GoldButton, Text } from "@/components/ui";
import { latestRevision } from "@/lib/data";
import { useOrder } from "@/lib/data/queries";
import { markRevisionSeen } from "@/lib/auth/session";
import {
  reductionFils,
  shortfallHeadline,
  supplyingLabel,
} from "@/lib/revision-copy";
import { colors, space } from "@/theme";
import { formatAed } from "@/lib/format";

/**
 * Acme cannot fill an order in full, shown once, as a takeover.
 *
 * Built as a short-supply note, because that is what it is. A kitchen already
 * reads this document: a delivery note that says what was ordered against what
 * arrived. Borrowing its shape means the client does not have to read a
 * sentence to learn what is missing, which is the whole job here. The figures
 * are the design; the prose is fine print at the bottom, where fine print
 * belongs.
 *
 * Three things carry weight, in this order: how many items are short, which
 * ones and by how much, and what it now costs. Nothing else on the screen
 * competes, and there is no apology: the client did nothing wrong and an
 * interface that opens by apologising buries the fact underneath its manners.
 *
 * The quantity pair is the hero. `Ordered` is struck and dimmed, `Supplying`
 * is large and white, and both are tabular so the columns line up and can be
 * compared down the page rather than read across it. A withdrawn line says
 * "None", not zero: a nought in a column of quantities is a number the eye
 * slides past.
 *
 * The money states its own arithmetic. A new total beside an old one asks the
 * client to do the subtraction and trust the result; showing the difference is
 * what makes the figure checkable, and a price a client can check is a price
 * they believe.
 */
export default function RevisionNotice() {
  const { reference } = useLocalSearchParams<{ reference?: string }>();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: order } = useOrder(reference ?? "");
  const revision = order ? latestRevision(order) : undefined;

  /**
   * Nothing to say, so say nothing. Reachable when a revision is superseded
   * between the list read that triggered this and the single order read here,
   * and an empty takeover with no exit is the worst outcome available.
   */
  if (!order || !revision) {
    return <View style={styles.screen} />;
  }

  const revisedAt =
    order.history.find((event) => event.kind === "revised")?.at ?? "";
  const seenKey = `${order.reference}:${revisedAt}`;

  /**
   * Record it, then go.
   *
   * Awaited, and the cache corrected by hand, because both were wrong and the
   * button looked broken for it: the write was fired and forgotten while the
   * seen list is cached forever, so the alert hook still believed this change
   * unseen and pushed this screen back over the order the moment it opened.
   *
   * `withAnchor` is what puts the orders list underneath the order. This
   * screen sits outside the tabs, so arriving at a route nested two
   * navigators deep builds that tab's stack from nothing, and without this it
   * is built holding the order alone: back from it leaves the tabs entirely
   * and lands on the shop, and the Orders tab goes on showing one order for
   * the rest of the session. Declaring `anchor` on the orders layout is not
   * enough on its own. Expo Router reads it when a navigator mounts and when
   * this flag asks for it, and nowhere else.
   */
  async function open() {
    await markRevisionSeen(seenKey);
    queryClient.setQueryData<Set<string>>(["seen-revisions"], (current) =>
      new Set(current ?? []).add(seenKey),
    );
    router.replace(`/orders/${order!.reference}`, { withAnchor: true });
  }

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingTop: insets.top + space.xl },
        ]}
      >
        <Text variant="display" color={colors.card}>
          {shortfallHeadline(revision)}
        </Text>
        <Text variant="reference" color={colors.gold} style={styles.reference}>
          {order.reference}
        </Text>

        {/* The ledger. Column heads earn their place because this is a table. */}
        <View style={styles.ledger}>
          <View style={styles.row}>
            <Text variant="meta" color={colors.onGreenMuted} style={styles.item}>
              Item
            </Text>
            <Text variant="meta" color={colors.onGreenMuted} style={styles.figure}>
              Ordered
            </Text>
            <Text variant="meta" color={colors.onGreenMuted} style={styles.figure}>
              Supplying
            </Text>
          </View>

          {revision.lines.map((line) => (
            <View key={line.code} style={[styles.row, styles.itemRow]}>
              <View style={styles.item}>
                <Text variant="bodyStrong" color={colors.card}>
                  {line.name}
                </Text>
                <Text variant="micro" color={colors.onGreenMuted}>
                  {line.unit}
                </Text>
              </View>

              <Text
                variant="price"
                color={colors.onGreenMuted}
                style={[styles.figure, styles.struck, styles.tabular]}
              >
                {line.quantityBefore}
              </Text>
              <Text
                variant="display"
                color={colors.card}
                style={[styles.figure, styles.tabular]}
              >
                {supplyingLabel(line)}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.money}>
          <Text variant="meta" color={colors.onGreenMuted}>
            New estimated total
          </Text>
          <Text variant="monogram" color={colors.card} style={styles.tabular}>
            {formatAed(revision.totalFilsAfter)}
          </Text>
          <Text
            variant="meta"
            color={colors.onGreenMuted}
            style={[styles.struck, styles.tabular]}
          >
            {formatAed(revision.totalFilsBefore)}
          </Text>
          <Text variant="bodyStrong" color={colors.gold} style={styles.tabular}>
            {formatAed(reductionFils(revision))} less
          </Text>
        </View>

        {/* Last, and small. This is reassurance, not news. */}
        <Text variant="micro" color={colors.onGreenMuted} style={styles.print}>
          Prices are unchanged. You are charged only for what Acme supplies, and
          the invoice is the final bill.
        </Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg }]}>
        <GoldButton label="View order" onPress={() => void open()} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Contact Acme about order ${order.reference}`}
          onPress={() => {
            void markRevisionSeen(seenKey);
            // Anchored for the same reason as the order above: contact is
            // nested in the account stack, and arriving with nothing beneath
            // it leaves no way back into the rest of the account.
            router.replace("/account/contact", { withAnchor: true });
          }}
          style={styles.contact}
        >
          <Text variant="button" color={colors.onGreenBody}>
            Contact Acme
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.greenDeep },
  body: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.md },
  reference: { marginTop: -space.xs },
  ledger: { marginTop: space.lg, gap: space.md },
  row: { flexDirection: "row", alignItems: "baseline", gap: space.sm },
  // Rows sit further apart than the name and its unit do, so each item reads
  // as one thing before the column it belongs to.
  itemRow: { paddingTop: space.sm },
  item: { flex: 1, minWidth: 0 },
  figure: { width: 74, textAlign: "right" },
  struck: { textDecorationLine: "line-through" },
  tabular: { fontVariant: ["tabular-nums"] },
  money: { marginTop: space.xl, gap: 2 },
  print: { marginTop: space.lg, maxWidth: 400 },
  footer: {
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    gap: space.sm,
  },
  contact: { alignItems: "center", paddingVertical: 10 },
});
