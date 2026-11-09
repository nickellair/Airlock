import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Card, EmptyState, GreenHeader, Skeleton, Text } from "@/components/ui";
import { BoxIcon } from "@/components/icons";
import { AssistantButton } from "@/components/domain/assistant";
import { OrderCard } from "@/components/domain/order-card";
import { orderCard } from "@/lib/data";
import { useOrders } from "@/lib/data/queries";
import { colors, scrollBottomInset, space } from "@/theme";
import { useScreenState } from "@/lib/use-screen-state";

const STATES = ["default", "empty", "loading"] as const;

/** My Orders. */
export default function Orders() {
  const state = useScreenState(STATES, "default");
  const insets = useSafeAreaInsets();
  const { data: fetched = [], isPending, isRefetching, refetch } = useOrders();
  const orders = state === "empty" ? [] : fetched;

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <View style={styles.headerTop}>
          <View style={styles.headerText}>
            <Text variant="micro" color={colors.onGreenMuted}>
              {orders.length === 1 ? "1 order" : `${orders.length} orders`}
            </Text>
            <Text variant="headerTitle" color={colors.card}>
              My Orders
            </Text>
          </View>
          <AssistantButton />
        </View>
      </GreenHeader>

      {state === "loading" || isPending ? (
        <View style={styles.body}>
          {[0, 1, 2].map((i) => (
            <Card key={i} style={styles.skeletonCard}>
              <Skeleton width="42%" />
              <Skeleton width="68%" height={9} />
              <Skeleton width="100%" height={9} />
              <Skeleton width="34%" height={13} />
            </Card>
          ))}
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.reference}
          /*
            The only way a client can ask for fresh orders. Nothing polls and
            nothing is pushed, so without this the only route to noticing that
            Acme changed an order is to leave the tab and come back.
          */
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              tintColor={colors.green}
              colors={[colors.green]}
            />
          }
          contentContainerStyle={[
            styles.body,
            { paddingBottom: scrollBottomInset(insets.bottom) },
          ]}
          renderItem={({ item }) => (
            <OrderCard
              order={orderCard(item)}
              totalLines={item.lines.length}
              onPress={() => router.push(`/orders/${item.reference}`)}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<BoxIcon size={32} color={colors.muted} />}
              title="No orders yet."
              body="Your orders will appear here."
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
  headerText: { flex: 1, minWidth: 0 },
  body: { padding: space.screen, gap: space.md },
  skeletonCard: { padding: space.md, gap: 8 },
});
