import { StyleSheet, View } from "react-native";
import { colors, space } from "@/theme";
import { Text } from "./text";

interface Props {
  icon?: React.ReactNode;
  title: string;
  body?: string;
  action?: React.ReactNode;
}

/**
 * The empty states are written copy in the spec ("Your cart is empty.",
 * "No orders yet."), so they are a deliverable rather than a fallback. Warm
 * and short, never "No records found".
 */
export function EmptyState({ icon, title, body, action }: Props) {
  return (
    <View style={styles.base}>
      {icon}
      <Text variant="sectionTitle" color={colors.ink} style={styles.centre}>
        {title}
      </Text>
      {body ? (
        <Text variant="body" color={colors.muted} style={styles.centre}>
          {body}
        </Text>
      ) : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    paddingHorizontal: space.xl,
    paddingVertical: 56,
  },
  centre: { textAlign: "center" },
});
