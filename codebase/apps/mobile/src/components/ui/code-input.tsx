import { Platform, StyleSheet, TextInput, View } from "react-native";
import { colors, radii, space } from "@/theme";
import { Text } from "./text";

interface Props {
  value: string;
  onChangeText: (next: string) => void;
  /** Paints the boxes in the danger colour after a wrong code. */
  invalid?: boolean;
  editable?: boolean;
  autoFocus?: boolean;
}

const LENGTH = 6;

/**
 * The six-digit sign-in code.
 *
 * ONE hidden TextInput stretched over six display boxes — NOT six inputs with
 * refs forwarding focus. That approach is the usual instinct and it is worse
 * in every way: paste fills only the first box, backspace at a boundary needs
 * hand-written key handling, and the OS autofill has no single field to target.
 *
 * With one input the platform does the work: paste, backspace and iOS's
 * "code from email" suggestion over the keyboard all come free.
 *
 * ANDROID CAVEAT, stated honestly: autoComplete="sms-otp" is SMS-only, so
 * Android will NOT auto-fill a code that arrived by email. Paste is the
 * Android path. Nothing can be done about that from here; it is a platform
 * limit, not a bug in this component.
 */
export function CodeInput({
  value,
  onChangeText,
  invalid = false,
  editable = true,
  autoFocus = true,
}: Props) {
  const digits = value.padEnd(LENGTH, " ").slice(0, LENGTH).split("");
  const activeIndex = Math.min(value.length, LENGTH - 1);

  return (
    <View style={styles.wrap}>
      <View style={styles.boxes} pointerEvents="none">
        {digits.map((digit, i) => {
          const filled = digit.trim() !== "";
          const active = editable && i === activeIndex && !invalid;

          return (
            <View
              key={i}
              style={[
                styles.box,
                filled && styles.boxFilled,
                active && styles.boxActive,
                invalid && styles.boxInvalid,
              ]}
            >
              <Text variant="display" color={colors.card}>
                {digit.trim()}
              </Text>
            </View>
          );
        })}
      </View>

      <TextInput
        value={value}
        onChangeText={(text) =>
          onChangeText(text.replace(/\D/g, "").slice(0, LENGTH))
        }
        maxLength={LENGTH}
        keyboardType="number-pad"
        autoFocus={autoFocus}
        editable={editable}
        caretHidden
        // iOS surfaces the code from Mail above the keyboard.
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === "android" ? "sms-otp" : "one-time-code"}
        style={styles.hidden}
        accessibilityLabel="Six digit sign-in code"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "relative" },
  boxes: { flexDirection: "row", gap: space.sm, justifyContent: "center" },
  box: {
    width: 46,
    height: 56,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.alpha.hairlineOnGreen,
    backgroundColor: colors.alpha.fieldOnGreen,
    alignItems: "center",
    justifyContent: "center",
  },
  boxFilled: { borderColor: colors.alpha.goldBorder },
  boxActive: { borderColor: colors.gold },
  boxInvalid: { borderColor: colors.danger },
  // Stretched over the boxes so a tap anywhere focuses it.
  hidden: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
  },
});
