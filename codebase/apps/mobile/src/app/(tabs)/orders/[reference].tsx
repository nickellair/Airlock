import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { orderTotals } from "@app/contracts";
import {
  Card,
  Divider,
  EmptyState,
  GreenHeader,
  PressableScale,
  Text,
  Thumb,
} from "@/components/ui";
import { ArrowLeft, BoxIcon } from "@/components/icons";
import { AddressCard } from "@/components/domain/address-card";
import { OrderSummary } from "@/components/domain/order-summary";
import { StatusTimeline } from "@/components/domain/status-timeline";
import { OrderRevisionNotice } from "@/components/domain/order-revision-notice";
import { clientStatusLabel, latestRevision } from "@/lib/data";
import { useOrder } from "@/lib/data/queries";
import { colors, scrollBottomInset, space } from "@/theme";
import { formatAed } from "@/lib/format";
import { productImage } from "@/lib/media";

/**
 * One order.
 *
 * No prototype reference for this screen — it is built from the tokens and the
 * spec. What it shows, and in this order: where the order has got to, the one
 * reference number Acme has entered, where it is going, what is on it, and what
 * it comes to.
 *
 * SO number only, and only once it exists. Picklists were removed from the
 * product (9 Sep 2026 D6); the shipment and invoice numbers Acme types later are
 * Acme-internal and the customer API never sends them (27 Nov 2026 D4).
 */
export default function OrderDetail() {
  const { reference } = useLocalSearchParams<{ reference: string }>();
  const insets = useSafeAreaInsets();
  const { data: order, isPending } = useOrder(reference ?? "");

  // Still fetching is not the same as not found, and the designed empty
  // state says "Order not found", so it must not show while a request is in
  // flight.
  if (!order) {
    if (isPending) return <View style={styles.screen} />;

    return (
      <View style={styles.screen}>
        <GreenHeader>
          <BackLink />
          <Text variant="headerTitle" color={colors.card}>
            Order not found
          </Text>
        </GreenHeader>
        <EmptyState
          icon={<BoxIcon size={32} color={colors.muted} />}
          title="We can't find that order."
          body="It may have been placed on another account."
        />
      </View>
    );
  }

  const totals = orderTotals(order.lines);
  const revision = latestRevision(order);

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <BackLink />
        <Text variant="headerTitle" color={colors.card}>
          {order.reference}
        </Text>
        <Text variant="micro" color={colors.onGreenBody}>
          {clientStatusLabel(order)}
        </Text>
      </GreenHeader>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: scrollBottomInset(insets.bottom) },
        ]}
      >
        {/*
          Above the timeline, and outside a Section, deliberately. This is the
          one thing on the screen the client did not already know, so it is the
          first thing they meet and it carries no section heading competing
          with its own.
        */}
        {revision ? (
          <OrderRevisionNotice
            revision={revision}
            reference={order.reference}
          />
        ) : null}

        <Section title="Progress">
          <Card style={styles.card}>
            <StatusTimeline order={order} />
          </Card>
        </Section>

        {order.soNumber ? (
          <Section title="Acme reference">
            <Card style={styles.soCard}>
              <Text variant="micro" color={colors.muted}>
                Sales order
              </Text>
              <Text variant="bodyStrong">{order.soNumber}</Text>
            </Card>
          </Section>
        ) : null}

        <Section title="Delivery address">
          <AddressCard address={order.address} />
        </Section>

        <Section title={`Items (${order.lines.length})`}>
          <Card style={styles.lines}>
            {order.lines.map((line, i) => (
              <View key={line.productId}>
                {i > 0 ? <Divider /> : null}
                <View style={styles.line}>
                  <Thumb source={productImage(line.imageUrl, "")} size={44} />
                  <View style={styles.lineBody}>
                    <Text variant="productName" numberOfLines={2}>
                      {line.name}
                    </Text>
                    <Text variant="micro" color={colors.muted}>
                      {line.quantity} × {formatAed(line.unitPriceFils)} / {line.unit}
                    </Text>
                  </View>
                  <Text variant="bodyStrong">
                    {formatAed(line.unitPriceFils * line.quantity)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        </Section>

        <Section title="Payment summary">
          <OrderSummary totals={totals} />
        </Section>
      </ScrollView>
    </View>
  );
}

function BackLink() {
  return (
    <PressableScale
      onPress={() => router.back()}
      accessibilityRole="button"
      accessibilityLabel="Back to orders"
      style={styles.back}
    >
      <ArrowLeft size={15} color={colors.onGreenMuted} />
      <Text variant="metaStrong" color={colors.onGreenMuted}>
        Orders
      </Text>
    </PressableScale>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" color={colors.muted}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    marginBottom: space.sm,
  },
  body: { padding: space.screen, gap: space.lg },
  section: { gap: space.sm },
  card: { padding: space.screen },
  soCard: { padding: space.md, gap: 2 },
  lines: { padding: 0 },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
  },
  lineBody: { flex: 1, minWidth: 0, gap: 1 },
});
