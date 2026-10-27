import { Stack } from "expo-router";
import { colors } from "@/theme";

/**
 * Orders keeps its own stack INSIDE the tabs, so the tab bar stays put while
 * a client drills into an order and back. Navigation placement must not shift
 * between screens.
 */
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
