import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { IconTile, PressableScale, Text } from "@/components/ui";
import { SparklesIcon } from "@/components/icons";
import { colors, gradients, radii, space } from "@/theme";

/**
 * The Acme Assistant entry points.
 *
 * Both open the chat (decision D1 of the assistant scope entry: the AI
 * assistant, always available, not a hand-off to WhatsApp). The ✨ sits in
 * every tab header and the card on Shop, so this one file is all four tabs.
 */
const openAssistant = () => router.push("/assistant");

/** The ✨ button in every tab header. */
export function AssistantButton() {
  return (
    <PressableScale
      onPress={openAssistant}
      accessibilityRole="button"
      accessibilityLabel="Acme Assistant"
      accessibilityHint="Opens the assistant"
      style={styles.button}
    >
      <SparklesIcon size={17} color={colors.goldSoft} />
    </PressableScale>
  );
}

/** The card on Shop. */
export function AssistantCard() {
  return (
    <PressableScale
      onPress={openAssistant}
      accessibilityRole="button"
      accessibilityLabel="Acme Assistant"
      accessibilityHint="Opens the assistant"
    >
      <LinearGradient {...gradients.greenCta} style={styles.card}>
        <View style={styles.bloom} pointerEvents="none" />

        <IconTile size={44} background={colors.gold} radius={radii.tile}>
          <SparklesIcon size={20} color={colors.onGold} />
        </IconTile>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text variant="cardTitle" color={colors.card}>
              Acme Assistant
            </Text>
            <View style={styles.aiPill}>
              <Text variant="microStrong" color={colors.goldSoft} style={styles.ai}>
                AI
              </Text>
            </View>
          </View>
          <Text variant="micro" color={colors.onGreenBody} numberOfLines={2}>
            Reorder your staples or build an order in seconds. Just ask.
          </Text>
        </View>

        <View style={styles.ask}>
          <Text variant="microStrong" color={colors.goldSoft}>
            Ask
          </Text>
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.alpha.chipOnGreen,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderRadius: radii.panel,
    padding: space.screen,
    overflow: "hidden",
  },
  bloom: {
    position: "absolute",
    right: -24,
    top: -32,
    width: 112,
    height: 112,
    borderRadius: radii.pill,
    backgroundColor: colors.alpha.goldWash,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  aiPill: {
    backgroundColor: colors.alpha.goldWash,
    borderRadius: radii.pill,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  ai: { fontSize: 8, lineHeight: 11, letterSpacing: 0.6 },
  ask: {
    backgroundColor: colors.alpha.chipOnGreen,
    borderRadius: radii.pill,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
});
