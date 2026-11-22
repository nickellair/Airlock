/**
 * Every screen × every designed state, as a flat list of links.
 *
 * Phase 1's screens are static, so states that a real cart or a real sign-in
 * would reach — an empty basket, a wrong code, a shortfall against the minimum
 * order value — have no path through the UI. Without this they would be
 * written and never seen, which is how empty-state copy ships broken.
 *
 * DELETING THIS LATER IS THREE PATHS: src/app/dev/, src/lib/dev/, and the
 * __DEV__ block at the bottom of src/app/(tabs)/account/index.tsx.
 */
export interface ScreenState {
  /** The route, with its state param where it takes one. */
  href: string;
  label: string;
  /** Why this state exists, for whoever is reviewing it. */
  note?: string;
}

export interface ScreenGroup {
  title: string;
  states: ScreenState[];
}

export const SCREEN_STATES: ScreenGroup[] = [
  {
    title: "Sign in",
    states: [
      { href: "/", label: "Splash", note: "Advances after ~2s, or on tap" },
      { href: "/sign-in", label: "Email" },
      { href: "/sign-in?state=invalid-email", label: "Email · not an address" },
      { href: "/sign-in?state=sending", label: "Email · sending" },
      { href: "/verify", label: "Code" },
      { href: "/verify?state=resend-ready", label: "Code · resend available" },
      { href: "/verify?state=wrong", label: "Code · wrong" },
      { href: "/verify?state=locked", label: "Code · too many tries" },
      { href: "/verify?state=expired", label: "Code · expired" },
    ],
  },
  {
    title: "Shop",
    states: [
      { href: "/shop", label: "Landing", note: "Announcements, divisions, categories" },
      { href: "/shop?state=category", label: "Category chosen" },
      { href: "/shop?state=searching", label: "Search results" },
      { href: "/shop?state=empty-search", label: "No results" },
      { href: "/shop?state=cart-active", label: "With the order bar" },
      { href: "/shop?state=loading", label: "Loading" },
    ],
  },
  {
    title: "Acme Assistant",
    states: [
      { href: "/assistant", label: "Live", note: "Answers from the stand-in under the demo" },
      { href: "/assistant?state=transcript", label: "A conversation", note: "Price, cart, order, account, off topic" },
      { href: "/assistant?state=typing", label: "Waiting for a reply" },
      { href: "/assistant?state=failed-offline", label: "Not sent · offline" },
      { href: "/assistant?state=failed-timeout", label: "No answer came back" },
      { href: "/assistant?state=limited", label: "Daily limit reached" },
      { href: "/assistant?state=unavailable", label: "Assistant unavailable" },
    ],
  },
  {
    title: "Cart",
    states: [
      { href: "/cart", label: "Ready", note: "AED 1,843.80 · 12 items" },
      { href: "/cart?state=no-address", label: "No address chosen" },
      { href: "/cart?state=below-mov", label: "Below the minimum" },
      { href: "/cart?state=empty", label: "Empty" },
      { href: "/cart?state=offline", label: "Offline" },
      { href: "/cart?state=loading", label: "Loading" },
      { href: "/address", label: "Choose address" },
      { href: "/address?state=none-selected", label: "Choose address · none yet" },
      { href: "/order-placed", label: "Order placed" },
    ],
  },
  {
    title: "Orders",
    states: [
      { href: "/orders", label: "List" },
      { href: "/orders?state=empty", label: "No orders yet" },
      { href: "/orders?state=loading", label: "Loading" },
      { href: "/orders/AC-841205", label: "Detail · placed" },
      { href: "/orders/AC-840992", label: "Detail · acknowledged" },
      { href: "/orders/AC-840788", label: "Detail · dispatched" },
      { href: "/orders/AC-840701", label: "Detail · delivered" },
      { href: "/orders/AC-000000", label: "Detail · not found" },
    ],
  },
  {
    title: "Account",
    states: [
      { href: "/account", label: "Profile" },
      { href: "/account/addresses", label: "Delivery addresses" },
      { href: "/account/contact", label: "Contact Acme" },
    ],
  },
];
