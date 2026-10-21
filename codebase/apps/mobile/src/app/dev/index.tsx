import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AddButton,
  Card,
  Chip,
  CodeInput,
  Divider,
  EmptyState,
  Entrance,
  GoldButton,
  GreenButton,
  GreenHeader,
  IconTile,
  Pill,
  Radio,
  SearchField,
  Skeleton,
  Stepper,
  Text,
  TextField,
  Thumb,
  useToast,
} from "@/components/ui";
import {
  BoxIcon,
  CheckIcon,
  LockIcon,
  MapPinIcon,
  SparklesIcon,
  TrashIcon,
} from "@/components/icons";
import { colors, radii, space, toneColors } from "@/theme";
import { formatAed } from "@/lib/format";

/**
 * Dev-only kitchen sink: every primitive in every state, on one screen.
 *
 * This is phase 1's gate — if it renders correctly the design system is sound,
 * before a single product screen exists. In phase 6 it becomes the states
 * index listing every screen x state. Deleted before release along with
 * src/lib/dev/ and the __DEV__ row on Account.
 */
export default function DevKitchenSink() {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [code, setCode] = useState("124");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState("All");

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <Text variant="eyebrow" color={colors.goldSoft}>
          Developer
        </Text>
        <Text variant="headerTitle" color={colors.card}>
          Kitchen sink
        </Text>
        <View style={styles.headerSearch}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery("")}
          />
        </View>
      </GreenHeader>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: insets.bottom + space.xl },
        ]}
      >
        <Section title="Type scale">
          <Card style={styles.pad}>
            <Text variant="display">Welcome back</Text>
            <Text variant="headerTitle">Header title</Text>
            <Text variant="reference">AC-841205</Text>
            <Text variant="sectionTitle">Section title</Text>
            <Text variant="productName">Chicken Breast Skinless Boneless</Text>
            <Text variant="body">Body copy, Inter 400 at 12.5px.</Text>
            <Text variant="meta" color={colors.muted}>
              PC-BRB · 10 x 1kg / carton
            </Text>
            <Text variant="micro" color={colors.muted}>
              Micro, 9.5px
            </Text>
            <Text variant="eyebrow" color={colors.muted}>
              Your reference
            </Text>
            <Text variant="label" color={colors.muted}>
              Deliver to
            </Text>
          </Card>
        </Section>

        <Section title="Money (hand-rolled, not Intl)">
          <Card style={styles.pad}>
            <Text variant="price" color={colors.green}>
              {formatAed(184380)}
            </Text>
            <Text variant="body">{formatAed(17200)}</Text>
            <Text variant="body">{formatAed(5)}</Text>
            <Text variant="body">{formatAed(123456789)}</Text>
          </Card>
        </Section>

        <Section title="Buttons">
          <GoldButton label="Place order →" onPress={() => toast("Gold tapped")} />
          <GoldButton
            label="Place order →"
            disabled
            disabledLabel="Select address"
          />
          <GreenButton label="Browse products" onPress={() => toast("Green tapped")} />
          <View style={styles.row}>
            <AddButton onPress={() => toast("Added (haptic)")} />
            <Stepper
              quantity={2}
              onIncrease={() => toast("+")}
              onDecrease={() => toast("−")}
            />
          </View>
        </Section>

        <Section title="Chips">
          <View style={styles.row}>
            {["All", "Poultry & Chicken", "Seafood"].map((c) => (
              <Chip
                key={c}
                label={c}
                selected={selected === c}
                onPress={() => setSelected(c)}
              />
            ))}
          </View>
        </Section>

        <Section title="Status pills (from ORDER_STATUS_FLOW tones)">
          <View style={styles.row}>
            <Pill label="Placed" {...toneColors.warn} />
            <Pill label="Acknowledged" {...toneColors.ok} />
            <Pill label="Dispatched" {...toneColors.info} />
            <Pill label="Delivered" {...toneColors.ok} />
          </View>
        </Section>

        <Section title="Thumbs & tiles (radial dome, no image)">
          <View style={styles.row}>
            <Thumb size={54} />
            <Thumb size={62} variant="tile" />
            <IconTile>
              <MapPinIcon size={16} color={colors.green} />
            </IconTile>
            <IconTile size={44} background={colors.gold} radius={16}>
              <SparklesIcon size={20} color={colors.onGold} />
            </IconTile>
            <IconTile>
              <TrashIcon size={16} color={colors.danger} />
            </IconTile>
          </View>
        </Section>

        <Section title="Locked price chip">
          <View style={[styles.row, styles.lockChip]}>
            <LockIcon size={9} color={colors.goldDk} />
            <Text variant="micro" color={colors.goldDk}>
              {formatAed(17200)} / carton · fixed
            </Text>
          </View>
        </Section>

        <Section title="Radio">
          <View style={styles.row}>
            <Radio selected />
            <Radio selected={false} />
          </View>
        </Section>

        <Section title="Dividers (dashed is dots — Android renders borderStyle solid)">
          <Card style={styles.pad}>
            <Divider />
            <View style={styles.spacer} />
            <Divider variant="dashed" />
          </Card>
        </Section>

        <Section title="Skeletons">
          <Card style={styles.pad}>
            <View style={styles.row}>
              <Skeleton width={54} height={54} radius={11} />
              <View style={styles.grow}>
                <Skeleton width="80%" />
                <View style={styles.spacerSm} />
                <Skeleton width="50%" height={9} />
                <View style={styles.spacerSm} />
                <Skeleton width="30%" height={13} />
              </View>
            </View>
          </Card>
        </Section>

        <Section title="Text field">
          <TextField
            label="Work email"
            placeholder="chef@restaurant.example"
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </Section>

        <Section title="Code input (one hidden input, six boxes)">
          <View style={styles.dark}>
            <CodeInput value={code} onChangeText={setCode} autoFocus={false} />
            <View style={styles.spacer} />
            <CodeInput
              value="129"
              onChangeText={() => {}}
              invalid
              autoFocus={false}
            />
          </View>
        </Section>

        <Section title="Empty state">
          <Card>
            <EmptyState
              icon={<BoxIcon size={34} color={colors.muted} />}
              title="No orders yet."
              body="Your orders will appear here."
            />
          </Card>
        </Section>

        <Section title="Entrance (staggered)">
          <View style={styles.row}>
            {[0, 1, 2, 3].map((i) => (
              <Entrance key={i} delay={i * 60}>
                <IconTile size={36} background={colors.tint.ok}>
                  <CheckIcon size={16} color={colors.ok} />
                </IconTile>
              </Entrance>
            ))}
          </View>
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text variant="label" color={colors.muted}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerSearch: { marginTop: space.sm },
  body: { padding: space.screen, gap: space.xl },
  section: { gap: space.sm },
  pad: { padding: space.md, gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  grow: { flex: 1 },
  spacer: { height: space.md },
  spacerSm: { height: 6 },
  lockChip: {
    alignSelf: "flex-start",
    backgroundColor: colors.alpha.goldWash,
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dark: {
    backgroundColor: colors.green,
    borderRadius: radii.card,
    padding: space.md,
    gap: space.sm,
  },
});
