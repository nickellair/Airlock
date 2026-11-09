import { Stack } from "expo-router";
import { colors } from "@/theme";

/**
 * Account's sub-views are routes rather than local state, so each is
 * linkable — including from the dev states index. The prototype switched them
 * with a useState, which works on screen and cannot be deep-linked or
 * reviewed in isolation.
 */

/**
 * The profile is this stack's root, for the same reason as Orders: a client
 * sent straight to `/account/contact`, which the order-change notice does,
 * must still find the rest of Account underneath it rather than a tab holding
 * one page and no way out. The caller passes `withAnchor` to ask for it.
 */
export const unstable_settings = { anchor: "index" };
export default function AccountLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    />
  );
}
