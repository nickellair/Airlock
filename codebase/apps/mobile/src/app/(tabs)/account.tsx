import { View, StyleSheet } from "react-native";
import { GreenHeader, Text } from "@/components/ui";
import { AssistantButton } from "@/components/domain/assistant";
import { colors } from "@/theme";

// Placeholder: replaced in the next phase.
export default function Placeholder() {
  return (
    <View style={styles.screen}>
      <GreenHeader>
        <View style={styles.row}>
          <Text variant="headerTitle" color={colors.card} style={styles.grow}>
            account
          </Text>
          <AssistantButton />
        </View>
      </GreenHeader>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: "row", alignItems: "center" },
  grow: { flex: 1 },
});
