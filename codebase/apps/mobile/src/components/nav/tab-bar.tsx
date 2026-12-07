import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabTrigger, type TabTriggerSlotProps } from "expo-router/ui";
import {
  CartIcon,
  HeartIcon,
  OrdersIcon,
  ShopIcon,
  UserIcon,
  type IconProps,
} from "@/components/icons";
import { colors, radii, TAB_BAR_HEIGHT, type } from "@/theme";
import { PressableScale, Text } from "@/components/ui";

/**
 * The bottom tab bar: "frosted white bar; the active tab is green with a small
 * gold dot".
 *
 * Five destinations, the most a tab bar should carry, and at the bottom where
 * primary destinations belong on mobile: a thumb reaches there without
 * crossing the screen. Favourites sits beside Shop because it is a shortcut
 * into shopping, and the order of the other four is unchanged so nobody's
 * thumb has to relearn them.
 *
 * THE ACTIVE STATE IS NOT COLOUR ALONE. Green-vs-muted is joined by the gold
 * indicator dot above the icon and a slight scale: navigation active states
 * have to survive for someone who cannot separate the two colours.
 *
 * NO BLUR. "Frosted" here is a 94%-opaque white, so at 6% transparency a real
 * blur is imperceptible — and on Android expo-blur would need a
 * BlurTargetView wrapper plus a documented bug where the blur fails to update
 * over a FlatList, which is exactly what sits behind this bar.
 */
const TABS: {
  name: string;
  href: string;
  label: string;
  Icon: (props: IconProps) => React.ReactElement;
}[] = [
  { name: "shop", href: "/shop", label: "Shop", Icon: ShopIcon },
  { name: "favourites", href: "/favourites", label: "Favourites", Icon: HeartIcon },
  { name: "cart", href: "/cart", label: "Cart", Icon: CartIcon },
  { name: "orders", href: "/orders", label: "Orders", Icon: OrdersIcon },
  { name: "account", href: "/account", label: "Account", Icon: UserIcon },
];

export function AcmeTabBar({ cartCount = 0 }: { cartCount?: number }) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        { height: TAB_BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom },
      ]}
    >
      {TABS.map(({ name, href, label, Icon }) => (
        <TabTrigger key={name} name={name} href={href} asChild>
          <AcmeTab
            label={label}
            Icon={Icon}
            badge={name === "cart" ? cartCount : 0}
          />
        </TabTrigger>
      ))}
    </View>
  );
}

interface TabProps extends TabTriggerSlotProps {
  label: string;
  Icon: (props: IconProps) => React.ReactElement;
  badge: number;
}

function AcmeTab({ label, Icon, badge, isFocused, ...rest }: TabProps) {
  const tint = isFocused ? colors.green : colors.muted;

  return (
    <PressableScale
      {...rest}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={
        badge > 0 ? `${label}, ${badge} items in cart` : label
      }
      style={styles.tab}
    >
      {/* The gold dot: the second, non-colour signal of the active tab. */}
      <View style={[styles.dot, isFocused && styles.dotOn]} />

      <View style={styles.iconWrap}>
        <Icon size={21} color={tint} />
        {badge > 0 ? (
          <View style={styles.badge}>
            <Text variant="microStrong" color={colors.onGold} style={styles.badgeText}>
              {badge}
            </Text>
          </View>
        ) : null}
      </View>

      <Text variant="micro" color={tint} style={styles.label}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.alpha.frostedBar,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 8,
    gap: 3,
  },
  dot: {
    width: 24,
    height: 3,
    borderRadius: radii.pill,
    backgroundColor: "transparent",
    marginBottom: 3,
  },
  dotOn: { backgroundColor: colors.gold },
  iconWrap: { position: "relative" },
  badge: {
    position: "absolute",
    right: -8,
    top: -5,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { ...type.microStrong, fontSize: 8.5, lineHeight: 11 },
  label: { marginTop: 1 },
});
