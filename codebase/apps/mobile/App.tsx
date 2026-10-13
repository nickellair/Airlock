import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View } from "react-native";
import { orderStatusSchema } from "@app/contracts";

export default function App() {
  // Proves @app/contracts resolves through Metro from inside the monorepo.
  const statuses = orderStatusSchema.options.join(" → ");

  return (
    <View style={styles.container}>
      <Text style={styles.title}>airlock</Text>
      <Text>{statuses}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "600",
  },
});
