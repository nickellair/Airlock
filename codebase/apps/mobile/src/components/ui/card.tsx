import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radii } from "@/theme";

interface Props {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Cream instead of white, for a sunken row inside a white card. */
  sunken?: boolean;
}

/** A white surface with the design's hairline border and 15px radius. */
export function Card({ children, style, sunken = false }: Props) {
  return (
    <View style={[styles.base, sunken && styles.sunken, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.card,
  },
  sunken: { backgroundColor: colors.cream },
});
