import { StyleSheet, View } from "react-native";
import {
  ORDER_STATUS_FLOW,
  type Order,
  type OrderStatus,
} from "@app/contracts";
import { Text } from "@/components/ui";
import { CheckIcon } from "@/components/icons";
import { colors, radii, space } from "@/theme";
import { formatDateTime } from "@/lib/format";

/**
 * The order's journey, every step, ticked off with a date and time.
 *
 * DERIVED FROM ORDER_STATUS_FLOW, never a local list of four names. The
 * contract's own comment says consumers should "read the flow from their own
 * config module rather than branching on these values directly", and a status is
 * removed by deleting it from that array, so collapsing to two statuses
 * requires no change here at all.
 *
 * Each state carries a shape as well as a colour: a done step holds a tick, the
 * current step is a ring, a pending step is an empty outline. Status must not
 * be signalled by colour alone, and "make statuses unmissable" is a rule in
 * the look-and-feel checklist.
 */
export function StatusTimeline({ order }: { order: Order }) {
  const reached = ORDER_STATUS_FLOW.findIndex((s) => s.id === order.status);

  return (
    <View style={styles.list}>
      {ORDER_STATUS_FLOW.map((step, i) => {
        const done = i < reached;
        const current = i === reached;
        const event = eventFor(order, step.id);
        const last = i === ORDER_STATUS_FLOW.length - 1;

        return (
          <View key={step.id} style={styles.step}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.node,
                  done && styles.nodeDone,
                  current && styles.nodeCurrent,
                ]}
              >
                {done || current ? (
                  <CheckIcon
                    size={12}
                    color={done ? colors.card : colors.gold}
                  />
                ) : null}
              </View>
              {!last ? (
                <View
                  style={[styles.connector, done && styles.connectorDone]}
                />
              ) : null}
            </View>

            <View style={styles.body}>
              <Text
                variant={current ? "bodyStrong" : "body"}
                color={done || current ? colors.ink : colors.muted}
              >
                {current ? step.clientLabel : step.label}
              </Text>
              {event ? (
                <Text variant="micro" color={colors.muted}>
                  {formatDateTime(event.at)}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * The history entry that moved the order to this status, if it happened.
 *
 * This used to compare `action` to the step label for equality with the case
 * folded, which quietly broke the moment an action read as anything else: an
 * order acknowledged with changes says "Acknowledged with changes", matched
 * nothing, and left the step undated. So the kind decides which events are
 * even candidates, and the label is then matched at the start rather than
 * whole, which is what lets a suffix exist at all.
 */
function eventFor(order: Order, status: OrderStatus) {
  const step = ORDER_STATUS_FLOW.find((s) => s.id === status);
  if (!step) return undefined;

  const label = step.label.toLowerCase();
  const first = ORDER_STATUS_FLOW[0]?.id;

  return order.history.find((e) => {
    // The client places an order; every step after that is Acme moving it on.
    if (e.kind === "placed") return status === first;
    if (e.kind !== "status" && e.kind !== "revised") return false;

    return e.action.toLowerCase().startsWith(label);
  });
}

const styles = StyleSheet.create({
  list: { gap: 0 },
  step: { flexDirection: "row", gap: space.md },
  rail: { alignItems: "center", width: 22 },
  node: {
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeDone: { backgroundColor: colors.green, borderColor: colors.green },
  nodeCurrent: { borderColor: colors.gold },
  connector: { flex: 1, width: 2, backgroundColor: colors.line, minHeight: 22 },
  connectorDone: { backgroundColor: colors.green },
  body: { flex: 1, paddingBottom: space.lg, gap: 1 },
});
