import { Text as RNText, type TextProps, type TextStyle } from "react-native";
import { colors, type as typeScale } from "@/theme";

type Variant = keyof typeof typeScale;

interface Props extends TextProps {
  variant?: Variant;
  color?: string;
  children: React.ReactNode;
}

/**
 * Every piece of text in the app goes through here, so a screen can never
 * invent a size, a weight or a letter-spacing.
 *
 * Note there is no `weight` prop: a custom fontFamily does not combine with
 * fontWeight on Android, so weight is chosen by picking a variant whose face
 * carries it. eslint and check:tokens both ban the prop outright.
 */
export function Text({
  variant = "body",
  color = colors.ink,
  style,
  children,
  ...rest
}: Props) {
  return (
    <RNText
      style={[typeScale[variant] as TextStyle, { color }, style]}
      {...rest}
    >
      {children}
    </RNText>
  );
}
