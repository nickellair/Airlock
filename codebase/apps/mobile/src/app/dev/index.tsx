import { SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Link, router } from "expo-router";
import { Card, GreenHeader, PressableScale, Text } from "@/components/ui";
import { ArrowLeft, ChevronRight } from "@/components/icons";
import { SCREEN_STATES } from "@/lib/dev/screen-states";
import { colors, space } from "@/theme";

/**
 * Dev-only index of every screen state.
 *
 * Reachable three ways: by URL, from a __DEV__ row at the bottom of Account,
 * and by long-pressing the Acme mark on the splash.
 */
export default function StatesIndex() {
  const insets = useSafeAreaInsets();

  const sections = SCREEN_STATES.map((group) => ({
    title: group.title,
    data: group.states,
  }));

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <PressableScale
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={styles.back}
        >
          <ArrowLeft size={15} color={colors.onGreenMuted} />
          <Text variant="metaStrong" color={colors.onGreenMuted}>
            Back
          </Text>
        </PressableScale>
        <Text variant="eyebrow" color={colors.goldSoft}>
          Developer
        </Text>
        <Text variant="headerTitle" color={colors.card}>
          Screen states
        </Text>
      </GreenHeader>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.href}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[
          styles.body,
          { paddingBottom: insets.bottom + space.xl },
        ]}
        renderSectionHeader={({ section }) => (
          <Text variant="label" color={colors.muted} style={styles.heading}>
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <Link href={item.href as never} asChild>
            <PressableScale accessibilityRole="link">
              <Card style={styles.row}>
                <View style={styles.rowText}>
                  <Text variant="bodyStrong">{item.label}</Text>
                  {item.note ? (
                    <Text variant="micro" color={colors.muted}>
                      {item.note}
                    </Text>
                  ) : null}
                </View>
                <ChevronRight size={16} color={colors.muted} />
              </Card>
            </PressableScale>
          </Link>
        )}
        ItemSeparatorComponent={() => <View style={styles.gap} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    marginBottom: space.sm,
  },
  body: { padding: space.screen },
  heading: { paddingTop: space.lg, paddingBottom: space.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.md,
  },
  rowText: { flex: 1, gap: 1 },
  gap: { height: space.sm },
});
