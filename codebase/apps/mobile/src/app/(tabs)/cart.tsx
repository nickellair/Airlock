import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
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
import { DEMO_CART_BELOW_MOV, type CartLine } from "@/lib/data";
import { useAddresses, usePlaceOrder } from "@/lib/data/queries";
import { useCart } from "@/lib/cart/cart-context";
import { ApiError } from "@/lib/api/failure";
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

  const { data: addresses = [] } = useAddresses();
  const placeOrder = usePlaceOrder();

  /**
   * The basket being placed, held still until this screen is behind the
   * confirmation.
   *
   * The cart is cleared the instant the server answers, so without this the
   * screen emptied itself and flashed "Your cart is empty" for the length of
   * the confirmation screen's fade. Holding a copy from the tap until the
   * screen is next focused means what the client is walking away from still
   * shows what they just placed.
   */
  const [placing, setPlacing] = useState<CartLine[] | null>(null);

  // Coming back to the tab releases the hold. By then the order is placed and
  // the real cart, empty, is what belongs on screen.
  useFocusEffect(
    useCallback(() => {
      setPlacing(null);
    }, []),
  );

  // The designed states keep forcing a particular basket, so ?state=empty and
  // ?state=below-mov stay reviewable without anyone having to empty the real
  // cart to see them. Every other state reads the live one.
  const lines =
    state === "empty"
      ? []
      : state === "below-mov"
        ? DEMO_CART_BELOW_MOV
        : (placing ?? cart.lines);

  // Editing is off while a state is forced, and while an order is in flight.
  // The controls would otherwise write to the live cart while the screen
  // renders something else, so a tap would change the badge and do nothing
  // visible to the row under your finger.
  const editable = state !== "empty" && state !== "below-mov" && placing === null;

  // A client with one address gets it chosen for them; this one has seven, so
  // the unset state is reachable and worth designing.
  const address = state === "no-address" ? undefined : addresses[0];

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
                ? "No items yet"
                : canPlace
                  ? `${itemCount(items)} · ready when you are`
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
                    onIncrease={editable ? cart.increase : undefined}
                    onDecrease={editable ? cart.decrease : undefined}
                    onRemove={editable ? cart.remove : undefined}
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

            {/* The server has the last word on whether an order may be
                placed, and it checks things this screen cannot: that the
                account is still active, that every product is still approved.
                Its message is written for a person, so it is shown as it
                arrives. */}
            {placeOrder.error instanceof ApiError ? (
              <Text variant="metaStrong" color={colors.danger} style={styles.note}>
                {placeOrder.error.message}
              </Text>
            ) : null}

            <GoldButton
              label="Place order →"
              busy={placing !== null}
              busyLabel="Placing your order"
              disabled={!canPlace}
              disabledLabel={!address ? "Select address" : "Place order →"}
              onHaptic={tapPlaceOrder}
              onPress={() => {
                if (!address) return;

                // Held before the request goes out, not after it returns, so
                // there is no frame in which the screen is neither editable
                // nor visibly working.
                setPlacing(lines);

                placeOrder.mutate(
                  {
                    addressId: address.id,
                    // Ids and quantities only. Prices come from the client's
                    // approved range on the server, never from here.
                    lines: lines.map((line) => ({
                      productId: line.product.productId,
                      quantity: line.quantity,
                    })),
                  },
                  {
                    onSuccess: ({ reference }) => {
                      // The basket has been placed, so it is no longer a
                      // basket. Clearing before navigating also means a back
                      // gesture cannot resubmit it, and the hold above is what
                      // keeps this screen looking untouched while it happens.
                      cart.clear();
                      router.push({
                        pathname: "/order-placed",
                        params: reference ? { reference } : {},
                      });
                    },
                    // Nothing was placed, so the hold comes off and the basket
                    // is editable again underneath the message.
                    onError: () => setPlacing(null),
                  },
                );
              }}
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
