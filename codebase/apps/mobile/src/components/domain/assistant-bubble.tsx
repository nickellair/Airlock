import { StyleSheet, View } from "react-native";
import { PressableScale, Text } from "@/components/ui";
import { colors, hitSlopFor, radii, space } from "@/theme";
import { TRY_AGAIN } from "@/lib/assistant/copy";

/**
 * A sentence in the Acme Assistant chat.
 *
 * The assistant's on a pale panel at the left, the client's in gold at the
 * right: the prototype's pair. The assistant's is a sentence and nothing
 * more, by design. Every figure it could have stated is on a card below it.
 */
export function AssistantSays({ text }: { text: string }) {
  return (
    <View style={[styles.bubble, styles.assistant]}>
      <Text variant="body" color={colors.onGreenText}>
        {text}
      </Text>
    </View>
  );
}

interface ClientSaysProps {
  text: string;
  /** Shown under a message that failed or got no answer. */
  failure?: string;
  /** Offered only on the last message, once it has failed. */
  onRetry?: () => void;
  waiting?: boolean;
}

export function ClientSays({ text, failure, onRetry, waiting }: ClientSaysProps) {
  return (
    <View style={styles.clientColumn}>
      <View style={[styles.bubble, styles.client, waiting && styles.waiting]}>
        <Text variant="body" color={colors.card}>
          {text}
        </Text>
      </View>

      {failure ? (
        <View style={styles.failure}>
          <Text variant="micro" color={colors.goldSoft} style={styles.failureText}>
            {failure}
          </Text>
          {onRetry ? (
            <PressableScale
              onPress={onRetry}
              accessibilityRole="button"
              accessibilityLabel={`${TRY_AGAIN}: ${text}`}
              hitSlop={hitSlopFor(18)}
            >
              <Text variant="microStrong" color={colors.gold}>
                {TRY_AGAIN}
              </Text>
            </PressableScale>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    maxWidth: "88%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radii.card,
  },
  assistant: {
    alignSelf: "flex-start",
    borderBottomLeftRadius: radii.badge,
    backgroundColor: colors.alpha.fieldOnGreen,
  },
  clientColumn: { alignItems: "flex-end", gap: space.xs },
  client: {
    borderBottomRightRadius: radii.badge,
    backgroundColor: colors.alpha.goldBubble,
  },
  /** Not yet answered. Quieter, not hidden: it is what the client said. */
  waiting: { opacity: 0.8 },
  failure: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: space.sm,
    maxWidth: "88%",
  },
  failureText: { textAlign: "right" },
});
