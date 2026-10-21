import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { colors, radii, type, space, MIN_TOUCH } from "@/theme";
import { Text } from "./text";

interface Props extends TextInputProps {
  label?: string;
  /** On the dark sign-in gradient rather than on cream. */
  onDark?: boolean;
}

/** A labelled input. Used on the sign-in screens, which are dark. */
export function TextField({ label, onDark = false, style, ...rest }: Props) {
  return (
    <View style={styles.wrap}>
      {label ? (
        <Text
          variant="label"
          color={onDark ? colors.goldSoft : colors.muted}
          style={styles.label}
        >
          {label}
        </Text>
      ) : null}
      <TextInput
        style={[
          styles.input,
          onDark ? styles.inputDark : styles.inputLight,
          style,
        ]}
        placeholderTextColor={
          onDark ? colors.onGreenFaint : colors.muted
        }
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: {},
  input: {
    ...type.body,
    minHeight: MIN_TOUCH,
    borderRadius: radii.control,
    borderWidth: 1,
    paddingHorizontal: space.md,
  },
  inputLight: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    color: colors.ink,
  },
  inputDark: {
    backgroundColor: colors.alpha.fieldOnGreen,
    borderColor: colors.alpha.hairlineOnGreen,
    color: colors.card,
  },
});
