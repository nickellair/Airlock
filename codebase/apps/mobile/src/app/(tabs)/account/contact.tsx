import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import {
  Card,
  Divider,
  GreenHeader,
  IconTile,
  PressableScale,
  Text,
} from "@/components/ui";
import {
  ArrowLeft,
  ClockIcon,
  MailIcon,
  MapPinIcon,
  MessageIcon,
  PhoneCallIcon,
} from "@/components/icons";
import { ACME_CONTACT } from "@/lib/data";
import { colors, gradients, radii, scrollBottomInset, space } from "@/theme";

/**
 * Contact Acme.
 *
 * Call, WhatsApp and Email hand off to the OS; working hours and the office
 * are plain rows, because tapping an address or an opening time promises
 * something that does not happen.
 *
 * Linking comes from react-native, so none of this needs a dependency. The
 * WhatsApp link uses wa.me with digits only — the format it requires.
 */
export default function Contact() {
  const insets = useSafeAreaInsets();
  const digits = ACME_CONTACT.whatsapp.replace(/\D/g, "");

  return (
    <View style={styles.screen}>
      <GreenHeader>
        <PressableScale
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back to profile"
          style={styles.back}
        >
          <ArrowLeft size={15} color={colors.onGreenMuted} />
          <Text variant="metaStrong" color={colors.onGreenMuted}>
            Profile
          </Text>
        </PressableScale>
        <Text variant="headerTitle" color={colors.card}>
          Contact Acme
        </Text>
      </GreenHeader>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: scrollBottomInset(insets.bottom) },
        ]}
      >
        <LinearGradient {...gradients.greenCta} style={styles.hero}>
          <Text variant="cardTitle" color={colors.card}>
            {ACME_CONTACT.company}
          </Text>
          <Text variant="micro" color={colors.onGreenBody}>
            {ACME_CONTACT.line}
          </Text>
        </LinearGradient>

        <Card style={styles.list}>
          <Row
            icon={<PhoneCallIcon size={15} color={colors.green} />}
            label="Call us"
            value={ACME_CONTACT.phone}
            onPress={() => Linking.openURL(`tel:${ACME_CONTACT.phone.replace(/\s/g, "")}`)}
          />
          <Divider />
          <Row
            icon={<MessageIcon size={15} color={colors.green} />}
            label="WhatsApp"
            value={ACME_CONTACT.whatsapp}
            onPress={() => Linking.openURL(`https://wa.me/${digits}`)}
          />
          <Divider />
          <Row
            icon={<MailIcon size={15} color={colors.green} />}
            label="Email"
            value={ACME_CONTACT.email}
            onPress={() => Linking.openURL(`mailto:${ACME_CONTACT.email}`)}
          />
          <Divider />
          <Row
            icon={<ClockIcon size={15} color={colors.green} />}
            label="Working hours"
            value={ACME_CONTACT.hours}
          />
          <Divider />
          <Row
            icon={<MapPinIcon size={15} color={colors.green} />}
            label="Office"
            value={ACME_CONTACT.office}
          />
        </Card>
      </ScrollView>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onPress?: () => void;
}) {
  const content = (
    <View style={styles.row}>
      <IconTile>{icon}</IconTile>
      <View style={styles.rowText}>
        <Text variant="micro" color={colors.muted}>
          {label}
        </Text>
        <Text variant="bodyStrong" numberOfLines={2}>
          {value}
        </Text>
      </View>
    </View>
  );

  if (!onPress) return content;

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`${label}, ${value}`}
    >
      {content}
    </PressableScale>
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
  body: { padding: space.screen, gap: space.lg },
  hero: { borderRadius: radii.panel, padding: space.screen, gap: 2 },
  list: { padding: 0 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
  },
  rowText: { flex: 1, minWidth: 0, gap: 1 },
});
