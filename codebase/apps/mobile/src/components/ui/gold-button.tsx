import {
  ActivityIndicator,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors, radii, shadows, gradients, MIN_TOUCH } from "@/theme";
import { PressableScale } from "./pressable-scale";
import { Text } from "./text";

interface Props {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** The copy shown instead of `label` while disabled, e.g. "Select address". */
  disabledLabel?: string;
  /**
   * An action of this button's is in flight.
   *
   * Separate from `disabled`, and checked first, because the two say opposite
   * things. Disabled means you cannot do this yet. Busy means you already did
   * it and it is happening. A busy button rendered as merely disabled is how
   * Place order spent the whole request looking untouched.
   */
  busy?: boolean;
  /** The copy shown while `busy`. */
  busyLabel?: string;
  onHaptic?: () => void;
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * The one primary action on a screen. "Gold gradient, dark text, bold. Only
 * ONE per screen" — the look-and-feel checklist asks you to count them.
 *
 * Disabled renders as a flat `line` fill rather than a dimmed gold, because a
 * translucent gold still reads as the main action.
 */
export function GoldButton({
  label,
  onPress,
  disabled = false,
  disabledLabel,
  busy = false,
  busyLabel,
  onHaptic,
  trailing,
  style,
}: Props) {
  const text = disabled ? (disabledLabel ?? label) : label;

  if (busy) {
    return (
      <View style={[styles.base, styles.disabled, style]}>
        <ActivityIndicator size="small" color={colors.muted} />
        <Text variant="button" color={colors.muted}>
          {busyLabel ?? label}
        </Text>
      </View>
    );
  }

  if (disabled) {
    return (
      <View style={[styles.base, styles.disabled, style]}>
        <Text variant="button" color={colors.muted}>
          {text}
        </Text>
      </View>
    );
  }

  return (
    <PressableScale
      onPress={onPress}
      onHaptic={onHaptic}
      accessibilityRole="button"
      accessibilityLabel={text}
      style={[shadows.goldGlow.boxShadow ? styles.shadowHost : null, style]}
    >
      <LinearGradient {...gradients.goldCta} style={styles.base}>
        <Text variant="button" color={colors.onGold}>
          {text}
        </Text>
        {trailing}
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radii.control,
    paddingHorizontal: 18,
  },
  // The glow lives on a wrapper: a boxShadow is clipped by overflow:hidden on
  // the same view, and the gradient clips to its own radius.
  shadowHost: { boxShadow: shadows.goldGlow.boxShadow },
  disabled: {
    backgroundColor: colors.line,
  },
});
