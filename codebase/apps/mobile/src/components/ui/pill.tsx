import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { radii } from "@/theme";
import { Text } from "./text";

interface Props {
  label: string;
  fg: string;
  bg: string;
  /**
   * Sits before the label. Decorative: the label already carries the meaning,
   * so it needs no accessibility label of its own.
   */
  icon?: ReactNode;
}

/**
 * A tinted status pill: soft background, matching text. Non-interactive.
 *
 * "Make statuses unmissable" / never "hide order status in small grey text",
 * so the colour always comes from a tone pair rather than from the muted ramp.
 *
 * Both colours are passed in rather than looked up here, which is what lets
 * the filled `done` pair invert this one without the component knowing.
 */
export function Pill({ label, fg, bg, icon }: Props) {
  return (
    <View style={[styles.base, { backgroundColor: bg }]}>
      {icon}
      <Text variant="microStrong" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    borderRadius: radii.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
});
