import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Card, EmptyState, GreenButton, GreenHeader, Skeleton, Text } from "@/components/ui";
import { HeartIcon } from "@/components/icons";
import { AssistantButton } from "@/components/domain/assistant";
import { LoadFailure } from "@/components/domain/load-failure";
import { ProductRow } from "@/components/domain/product-row";
import type { ShopProduct } from "@/lib/data";
import { useProducts } from "@/lib/data/queries";
import { useCart } from "@/lib/cart/cart-context";
import { useFavourites } from "@/lib/use-favourites";
import { useScreenState } from "@/lib/use-screen-state";
import { colors, scrollBottomInset, space } from "@/theme";

const STATES = ["default", "empty", "loading"] as const;

/**
 * Favourites: the products a client has hearted, ready to order again.
 *
 * Built from the same rows as Shop, with the same + ADD and stepper, because
 * this is a shortcut into shopping rather than a separate place. A to Z, the
 * order Shop lists them in, so a list used every week stays where the hand
 * expects it instead of reshuffling whenever something is added.
 *
 * UNSAVING HERE DOES NOT REMOVE THE ROW. Its heart empties and it stays until
 * the client leaves the tab. A row vanishing under the finger makes a mis-tap
 * expensive: the product would have to be found again in Shop. Staying put
 * makes it one more tap to undo. The list is taken afresh each time the tab
 * is opened, which is when the emptied rows go.
 *
 * Favourites that have left the client's range are not shown, because there
 * is nothing to order. They are kept, and return if the product does.
 */
export default function Favourites() {
  const state = useScreenState(STATES, "default");
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const products = useProducts();
  const { favourites, toggle, isPending: favouritesPending, failure } = useFavourites();
  const productsPending = products.isPending;
  const cart = useCart();
  const { add, increase, decrease, quantityOf } = cart;

  /** What was saved when the tab was opened. See UNSAVING above. */
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set());

  useFocusEffect(
    useCallback(() => {
      setOpened(new Set(queryClient.getQueryData<string[]>(["favourites"]) ?? []));
    }, [queryClient]),
  );

  const rows = useMemo(
    () =>
      state === "empty"
        ? []
        : (products.data ?? []).filter(
            (p) => favourites.has(p.productId) || opened.has(p.productId),
          ),
    [state, products.data, favourites, opened],
  );
  const saved = rows.filter((p) => favourites.has(p.productId)).length;

  const loading = state === "loading" || productsPending || favouritesPending;

  const renderProduct = useCallback(
    ({ item }: { item: ShopProduct }) => (
      <View style={styles.rowWrap}>
        <ProductRow
          product={item}
          animate={false}
          quantity={quantityOf(item.productId)}
          onAdd={add}
          onIncrease={increase}
          onDecrease={decrease}
          favourite={favourites.has(item.productId)}
          onToggleFavourite={toggle}
        />
      </View>
    ),
    [quantityOf, add, increase, decrease, favourites, toggle],
  );

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <View style={styles.headerTop}>
          <View style={styles.headerText}>
            <Text variant="micro" color={colors.onGreenMuted}>
              {loading
                ? " "
                : saved === 0
                  ? "Nothing saved yet"
                  : `${saved} ${saved === 1 ? "product" : "products"} saved`}
            </Text>
            <Text variant="headerTitle" color={colors.card}>
              Favourites
            </Text>
          </View>
          <AssistantButton />
        </View>
      </GreenHeader>

      {loading ? (
        <FavouritesSkeleton />
      ) : products.isError || failure ? (
        <LoadFailure
          title="Your favourites didn't load."
          error={products.error ?? failure?.error}
          onRetry={() => {
            void products.refetch();
            void failure?.retry();
          }}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<HeartIcon size={32} color={colors.muted} />}
          title="No favourites yet."
          body="Tap the heart on a product's photo in Shop to keep it here for quick ordering."
          action={<GreenButton label="Browse products" onPress={() => router.push("/shop")} />}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.productId}
          renderItem={renderProduct}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: scrollBottomInset(insets.bottom, cart.lines.length > 0) },
          ]}
        />
      )}
    </View>
  );
}

/** Grey rows in the list's own geometry, never a blank screen. */
function FavouritesSkeleton() {
  return (
    <View style={styles.skeleton}>
      {[0, 1, 2, 3].map((i) => (
        <Card key={i} style={styles.skeletonRow}>
          <Skeleton width={54} height={54} radius={11} />
          <View style={styles.skeletonBody}>
            <Skeleton width="78%" />
            <Skeleton width="44%" height={9} />
            <Skeleton width="30%" height={13} />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
  headerText: { flex: 1, minWidth: 0 },
  list: { paddingTop: space.md },
  rowWrap: { paddingHorizontal: space.screen, paddingBottom: space.sm },
  skeleton: { padding: space.screen, gap: space.md },
  skeletonRow: { flexDirection: "row", gap: space.md, padding: space.sm },
  skeletonBody: { flex: 1, gap: 6, justifyContent: "center" },
});
