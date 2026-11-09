import { Stack } from "expo-router";
import { colors } from "@/theme";

/**
 * Orders keeps its own stack INSIDE the tabs, so the tab bar stays put while
 * a client drills into an order and back. Navigation placement must not shift
 * between screens.
 */

/**
 * The list is this stack's root.
 *
 * It names what belongs underneath a route arrived at from outside the tabs.
 * Without that, `/orders/AC-841180` opened from the order-change notice makes
 * the detail the only entry here: the list is never put under it, the Orders
 * tab shows one order for the rest of the session, and back from it leaves
 * the tabs for the shop. Tapping a card from the list cannot cause this,
 * which is why nothing hit it until the notice began opening orders directly.
 *
 * This declaration is necessary and not sufficient. Expo Router reads it when
 * this navigator mounts and when a caller passes `withAnchor`, so the caller
 * has to ask: see `open()` in app/revision-notice.tsx.
 *
 * `anchor`, not `initialRouteName`: the latter still works in SDK 58 but logs
 * a deprecation warning.
 */
export const unstable_settings = { anchor: "index" };
export default function OrdersLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}
