import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "@/theme";

interface Props {
  /**
   * `dashed` is drawn as a row of dots rather than with borderStyle.
   * React Native's borderStyle:"dashed" renders SOLID on Android for thin
   * borders, so a dashed rule would silently differ between platforms. The
   * design uses dashed rules in the cart summary and on address cards, so the
   * workaround lives here once instead of being rediscovered per screen.
   */
  variant?: "solid" | "dashed";
  color?: string;
  style?: StyleProp<ViewStyle>;
}

const DOTS = 72;

export function Divider({
  variant = "solid",
  color = colors.line,
  style,
}: Props) {
  if (variant === "solid") {
    return <View style={[styles.solid, { backgroundColor: color }, style]} />;
  }

  return (
    <View style={[styles.dashRow, style]}>
      {Array.from({ length: DOTS }, (_, i) => (
        <View key={i} style={[styles.dash, { backgroundColor: color }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  solid: { height: StyleSheet.hairlineWidth },
  dashRow: {
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    height: 1,
  },
  dash: { width: 3, height: 1, marginRight: 3 },
});
