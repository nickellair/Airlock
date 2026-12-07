import { StyleSheet, View } from "react-native";
import { TabList, TabSlot, TabTrigger, Tabs } from "expo-router/ui";
import { AcmeTabBar } from "@/components/nav/tab-bar";
import { OrderBar } from "@/components/nav/order-bar";
import { useCart } from "@/lib/cart/cart-context";
import { useOrderNotifications } from "@/lib/notifications";
import { useRevisionAlert } from "@/lib/use-revision-alert";
import { colors } from "@/theme";

/**
 * The five-tab shell.
 *
 * Built on the headless `expo-router/ui` API rather than the `Tabs` component
 * from `expo-router`, which documents no way to substitute the bar. The design
 * needs a gold indicator dot ABOVE the icon, a gold count badge, and exact
 * 62pt geometry, so the bar is drawn here and the router is told only how
 * triggers map to routes.
 *
 * The hidden TabList is the documented mechanism for that, not a trick: it
 * registers the trigger-to-href mapping while the visible bar is placed
 * wherever the layout wants it.
 *
 * ORDER MATTERS. TabSlot renders first so the bar and the floating order bar
 * paint on top of it — expo-router/ui draws in document order, so no zIndex
 * is involved.
 *
 * Orders and Account nest their own stacks INSIDE this layout, so the tab bar
 * stays put while a client drills into an order or their addresses.
 * Navigation placement must not change between screens, and the prototype
 * keeps the bar visible on exactly those sub-views.
 */
export default function TabsLayout() {
  // Both the badge and the floating bar read the one cart, so they cannot
  // disagree about what is in it.
  const { lines, itemCount } = useCart();

  // Here rather than at the splash, so the takeover's "View the order" has a
  // mounted tab tree to navigate into. See use-revision-alert.ts.
  useRevisionAlert();

  // Push registration, tap-to-open and refetch-on-arrival. Here for the same
  // reason: a tapped notification needs mounted tabs to open the order in.
  useOrderNotifications();

  return (
    <Tabs>
      <View style={styles.body}>
        <TabSlot />
      </View>

      <OrderBar lines={lines} />
      <AcmeTabBar cartCount={itemCount} />

      <TabList style={styles.hidden}>
        <TabTrigger name="shop" href="/shop" />
        <TabTrigger name="favourites" href="/favourites" />
        <TabTrigger name="cart" href="/cart" />
        <TabTrigger name="orders" href="/orders" />
        <TabTrigger name="account" href="/account" />
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, backgroundColor: colors.bg },
  hidden: { display: "none" },
});
