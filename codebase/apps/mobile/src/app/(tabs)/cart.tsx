import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { meetsMinimumOrderValue, orderTotals } from "@app/contracts";
import {
  Card,
  EmptyState,
  GoldButton,
  GreenButton,
  GreenHeader,
  Skeleton,
  Text,
} from "@/components/ui";
import { ShopIcon } from "@/components/icons";
import { AssistantButton } from "@/components/domain/assistant";
import { CartLineRow } from "@/components/domain/cart-line";
import { DeliverToRow } from "@/components/domain/deliver-to-row";
import { MovNotice } from "@/components/domain/mov-notice";
import { OrderSummary } from "@/components/domain/order-summary";
import { ADDRESSES, DEMO_CART_BELOW_MOV } from "@/lib/data";
import { useCart } from "@/lib/cart/cart-context";
import { colors, space } from "@/theme";
import { itemCount } from "@/lib/format";
import { tapPlaceOrder } from "@/lib/haptics";
import { useScreenState } from "@/lib/use-screen-state";

const STATES = [
  "ready",
  "no-address",
  "below-mov",
  "empty",
  "offline",
  "loading",
] as const;

/**
 * Cart — the client's draft order.
 *
 * "No payment now. Acme will confirm your order." There is no payment step
 * anywhere in this app; the button says Place order, never Pay.
 */
export default function Cart() {
  const state = useScreenState(STATES, "ready");
  const insets = useSafeAreaInsets();
  const cart = useCart();

  // The designed states keep forcing a particular basket, so ?state=empty and
  // ?state=below-mov stay reviewable without anyone having to empty the real
  // cart to see them. Every other state reads the live one.
  const lines =
    state === "empty" ? [] : state === "below-mov" ? DEMO_CART_BELOW_MOV : cart.lines;

  // Editing is off while a state is forced. The controls would otherwise
  // write to the live cart while the screen renders a fixture, so a tap would
  // change the badge and do nothing visible to the row under your finger.
  const editable = state !== "empty" && state !== "below-mov";

  // A client with one address gets it chosen for them; this one has seven, so
  // the unset state is reachable and worth designing.
  const address = state === "no-address" ? undefined : ADDRESSES[0];

  const totals = orderTotals(
    lines.map((l) => ({
      quantity: l.quantity,
      unitPriceFils: l.product.clientPriceFils,
    })),
  );
  const items = lines.reduce((n, l) => n + l.quantity, 0);

  const meetsMinimum = meetsMinimumOrderValue(totals);
  const canPlace = Boolean(address) && meetsMinimum;

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <View style={styles.headerTop}>
          <View style={styles.headerText}>
            <Text variant="micro" color={colors.onGreenMuted}>
              {lines.length === 0
                ? "Review & confirm"
                : canPlace
                  ? `${itemCount(items)} · ready to submit`
                  : itemCount(items)}
            </Text>
            <Text variant="headerTitle" color={colors.card}>
              My Cart
            </Text>
          </View>
          <AssistantButton />
        </View>
      </GreenHeader>

      {state === "offline" ? (
        <View style={styles.offline}>
          <Text variant="metaStrong" color={colors.info}>
            You&apos;re offline. Your cart is saved.
          </Text>
        </View>
      ) : null}

      {state === "loading" ? (
        <CartSkeleton />
      ) : lines.length === 0 ? (
        <EmptyState
          icon={<ShopIcon size={32} color={colors.muted} />}
          title="Your cart is empty."
          body="Add items from your approved products to build an order."
          action={
            <GreenButton label="Browse products" onPress={() => router.push("/shop")} />
          }
        />
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <DeliverToRow address={address} onPress={() => router.push("/address")} />

            <View>
              <Text variant="label" color={colors.muted} style={styles.label}>
                Order items
              </Text>
              {/* One card with hairlines between rows, not a card per row:
                  the lines are one list, and separate cards would read as
                  separate orders. */}
              <Card style={styles.lines}>
                {lines.map((line, i) => (
                  <CartLineRow
                    key={line.product.productId}
                    line={line}
                    divided={i > 0}
                    onIncrease={
                      editable ? () => cart.increase(line.product.productId) : undefined
                    }
                    onDecrease={
                      editable ? () => cart.decrease(line.product.productId) : undefined
                    }
                    onRemove={
                      editable ? () => cart.remove(line.product.productId) : undefined
                    }
                  />
                ))}
              </Card>
            </View>

            <View>
              <Text variant="label" color={colors.muted} style={styles.label}>
                Payment summary
              </Text>
              <OrderSummary totals={totals} />
            </View>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
            {!meetsMinimum ? <MovNotice totals={totals} /> : null}

            <GoldButton
              label="Place order →"
              disabled={!canPlace}
              disabledLabel={!address ? "Select address" : "Place order →"}
              onHaptic={tapPlaceOrder}
              onPress={() => router.push("/order-placed")}
            />

            <Text variant="micro" color={colors.muted} style={styles.note}>
              No payment now. Acme will confirm your order.
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

function CartSkeleton() {
  return (
    <View style={styles.body}>
      <Skeleton height={64} radius={15} />
      {[0, 1, 2].map((i) => (
        <Card key={i} style={styles.skeletonRow}>
          <Skeleton width={58} height={58} radius={11} />
          <View style={styles.skeletonBody}>
            <Skeleton width="76%" />
            <Skeleton width="48%" height={9} />
            <Skeleton width="36%" height={13} />
          </View>
        </Card>
      ))}
      <Skeleton height={112} radius={15} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
  headerText: { flex: 1, minWidth: 0 },
  offline: {
    backgroundColor: colors.tint.info,
    paddingHorizontal: space.screen,
    paddingVertical: 7,
  },
  body: { padding: space.screen, gap: space.lg },
  label: { marginBottom: space.sm },
  lines: { padding: 0 },
  footer: {
    paddingHorizontal: space.screen,
    paddingTop: space.md,
    gap: space.sm,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  note: { textAlign: "center" },
  skeletonRow: { flexDirection: "row", gap: space.md, padding: space.md },
  skeletonBody: { flex: 1, gap: 6, justifyContent: "center" },
});
