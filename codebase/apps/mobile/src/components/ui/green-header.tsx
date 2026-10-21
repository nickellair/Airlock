import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, space } from "@/theme";

interface Props {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * The deep-green header every tab sits under.
 *
 * It replaces two web-only things from the prototype: the fake iOS status bar
 * (a hardcoded "9:41" with drawn signal/wifi/battery glyphs) and the 44px of
 * padding that reserved room for it. Here that height is the real
 * useSafeAreaInsets().top, so the header fills to the very top of the device
 * and nothing hides under a notch or a Dynamic Island.
 *
 * It is deliberately rendered OUTSIDE the scroll view (the prototype's
 * `flex-none`), not via stickyHeaderIndices: a sticky header can be scrolled
 * a pixel before it pins, which would flash cream behind the status bar.
 */
export function GreenHeader({ children, style }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[styles.base, { paddingTop: insets.top + space.xs }, style]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.green,
    paddingHorizontal: space.screen,
    paddingBottom: 10,
  },
});
