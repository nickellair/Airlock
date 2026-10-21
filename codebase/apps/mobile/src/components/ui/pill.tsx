import { StyleSheet, View } from "react-native";
import { radii } from "@/theme";
import { Text } from "./text";

interface Props {
  label: string;
  fg: string;
  bg: string;
}

/**
 * A tinted status pill: soft background, matching text. Non-interactive.
 *
 * "Make statuses unmissable" / never "hide order status in small grey text",
 * so the colour always comes from a tone pair rather than from the muted ramp.
 */
export function Pill({ label, fg, bg }: Props) {
  return (
    <View style={[styles.base, { backgroundColor: bg }]}>
      <Text variant="microStrong" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: "flex-start",
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
});
