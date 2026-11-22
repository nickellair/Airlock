import { StyleSheet, View } from "react-native";
import type { AssistantCartProposal } from "@app/contracts";
import { Card, Divider, GreenButton, Text } from "@/components/ui";
import { Money } from "./money";
import { MovNotice } from "./mov-notice";
import { colors, space } from "@/theme";
import { formatAed } from "@/lib/format";
import { CART_CARD } from "@/lib/assistant/copy";

interface Props {
  proposal: AssistantCartProposal;
  /** The sentences about lines raised to their minimum. */
  raised: string[];
  /** Only on the newest card. See latestProposalReplyId. */
  onReview?: () => void;
}

/**
 * What the Acme Assistant just put in the cart.
 *
 * Already in it: a proposal is taken in as the reply arrives, and only ever
 * adds or raises. This card says what changed and where the cart now stands
 * against the minimum order value, measured on the whole cart before VAT, as
 * the Cart screen measures it.
 *
 * It does not place the order (decision of 22 Nov). Its one button leads to
 * the Cart screen, which chooses the address and places it, so there is a
 * single way to place an order in the app. Green, not gold: Send is this
 * screen's one gold button, and the newest card is the only one with a
 * button at all, because an older card describes a cart that has moved on.
 */
export function AssistantCartCard({ proposal, raised, onReview }: Props) {
  // From the data, not from whether the reply carried the notice: an item
  // that cannot be ordered is always worth saying.
  const unavailable = proposal.unavailable;

  return (
    <Card style={styles.card}>
      <Text variant="eyebrow" color={colors.muted}>
        {CART_CARD.eyebrow}
      </Text>

      <View style={styles.lines}>
        {proposal.lines.map((line) => (
          <View key={line.product.productId} style={styles.line}>
            <View style={styles.lineText}>
              <Text variant="bodyStrong" color={colors.ink} numberOfLines={2}>
                {line.quantity} × {line.product.name}
              </Text>
              <Text variant="micro" color={colors.muted}>
                {line.product.packing}
              </Text>
              {line.raisedFrom !== undefined ? (
                <Text variant="micro" color={colors.warn}>
                  {CART_CARD.raised(line.raisedFrom)}
                </Text>
              ) : null}
            </View>
            <Money fils={line.product.clientPriceFils} unit={line.product.unit} />
          </View>
        ))}
      </View>

      {raised.map((sentence) => (
        <Text key={sentence} variant="micro" color={colors.muted}>
          {sentence}
        </Text>
      ))}

      {unavailable.length > 0 ? (
        <View style={styles.unavailable}>
          <Text variant="metaStrong" color={colors.danger}>
            {CART_CARD.unavailableHeading}
          </Text>
          {unavailable.map((item, index) => (
            <Text key={item.productId ?? item.name ?? index} variant="micro" color={colors.muted}>
              {item.name ?? CART_CARD.unnamed}
            </Text>
          ))}
        </View>
      ) : null}

      <Divider />

      <View style={styles.subtotal}>
        <Text variant="micro" color={colors.muted}>
          {CART_CARD.subtotal} · {CART_CARD.beforeVat}
        </Text>
        <Text variant="price" color={colors.green}>
          {formatAed(proposal.totals.subtotalFils)}
        </Text>
      </View>

      {proposal.meetsMinimum ? null : <MovNotice totals={proposal.totals} />}

      {onReview ? (
        <View style={styles.action}>
          <GreenButton label={CART_CARD.review} onPress={onReview} />
          <Text variant="micro" color={colors.muted} style={styles.caption}>
            {CART_CARD.caption}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: space.md, gap: space.sm },
  lines: { gap: space.sm },
  line: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
  lineText: { flex: 1, minWidth: 0, gap: 1 },
  unavailable: { gap: 2 },
  subtotal: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  action: { gap: space.xs, marginTop: space.xs },
  caption: { textAlign: "center" },
});
