import { View, Text, StyleSheet } from "react-native";
import { Link } from "expo-router";
import { colors, type, space } from "@/theme";

/**
 * Typed routes are off this phase (there is no `expo typegen` command in SDK
 * 57 and .expo/ is gitignored, so CI would have no route types). This screen is
 * the mitigation: a bad href fails loudly here instead of rendering blank.
 */
export default function NotFound() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>This screen doesn&apos;t exist.</Text>
      <Link href="/" style={styles.link}>
        Go to the start
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    backgroundColor: colors.cream,
    padding: space.xl,
  },
  title: { ...type.sectionTitle, color: colors.ink },
  link: { ...type.bodyStrong, color: colors.green },
});
