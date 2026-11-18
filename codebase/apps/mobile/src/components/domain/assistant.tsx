import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { IconTile, PressableScale, Text, useToast } from "@/components/ui";
import { SparklesIcon } from "@/components/icons";
import { colors, gradients, radii, space } from "@/theme";

/**
 * The Acme Assistant entry points.
 *
 * BOTH ARE INERT UNTIL THE CHAT SCREEN EXISTS. Decision D9 is closed (see
 * wiki/decision-log/2026-11-13-assistant-scope.md): this is an AI assistant,
 * always available, and it does not hand off to WhatsApp. What is missing is
 * the conversation itself, not the decision.
 *
 * They are not, however, dead. An affordance that does not even dip under a
 * finger reads as broken, and the look-and-feel checklist requires that every
 * button responds to a tap. So both keep full press feedback and say one
 * honest line about where they went. That line is the single thing to delete
 * when the chat screen lands.
 */
const COMING_SOON = "The Acme Assistant is coming soon.";

/** The ✨ button in every tab header. */
export function AssistantButton() {
  const toast = useToast();

  return (
    <PressableScale
      onPress={() => toast(COMING_SOON)}
      accessibilityRole="button"
      accessibilityLabel="Acme Assistant, coming soon"
      style={styles.button}
    >
      <SparklesIcon size={17} color={colors.goldSoft} />
    </PressableScale>
  );
}

/** The card on Shop. */
export function AssistantCard() {
  const toast = useToast();

  return (
    <PressableScale
      onPress={() => toast(COMING_SOON)}
      accessibilityRole="button"
      accessibilityLabel="Acme Assistant, coming soon"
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
