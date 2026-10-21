import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, radii, gradients, MIN_TOUCH } from "@/theme";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";

interface Props {
  label: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Secondary emphasis: "Browse products" on the empty cart, "Ask" on the
 * assistant card. Green rather than gold so it never competes with the one
 * primary action.
 */
export function GreenButton({ label, onPress, style }: Props) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={style}
    >
      <LinearGradient {...gradients.greenCta} style={styles.base}>
        <Text variant="button" color={colors.card}>
          {label}
        </Text>
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.pill,
    paddingHorizontal: 20,
  },
});
