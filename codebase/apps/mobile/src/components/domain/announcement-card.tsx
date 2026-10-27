import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { PressableScale, Text } from "@/components/ui";
import { colors, gradients, radii, space } from "@/theme";
import type { Announcement } from "@/lib/data/fixtures/announcements";

interface Props {
  announcement: Announcement;
  width: number;
  onPress?: () => void;
}

/**
 * An offer card from Acme.
 *
 * Required by the spec's Shop section and absent from the approved prototype,
 * so it is designed fresh — but in the vocabulary already established by the
 * assistant card: the same green gradient, the same gold eyebrow, the same
 * 18pt radius. They sit one above the other on Shop, so they have to read as
 * siblings rather than two unrelated inventions.
 *
 * The qualifier line ("Discount applied by Acme at invoicing") is rendered
 * quieter than the body but still present: the app takes no payment and shows
 * no discounted price, so where a discount actually happens has to be said.
 */
export function AnnouncementCard({ announcement, width, onPress }: Props) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${announcement.title}. ${announcement.body}`}
      style={{ width }}
    >
      <LinearGradient {...gradients.greenCta} style={styles.card}>
        <View style={styles.bloom} pointerEvents="none" />

        <Text variant="label" color={colors.goldSoft}>
          From Acme
        </Text>
        <Text variant="cardTitle" color={colors.card} numberOfLines={2}>
          {announcement.title}
        </Text>
        <Text variant="micro" color={colors.onGreenBody} numberOfLines={2}>
          {announcement.body}
        </Text>
        {announcement.note ? (
          <Text variant="micro" color={colors.onGreenFooter}>
            {announcement.note}
          </Text>
        ) : null}
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.panel,
    padding: space.screen,
    gap: 3,
    overflow: "hidden",
    minHeight: 104,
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
});
