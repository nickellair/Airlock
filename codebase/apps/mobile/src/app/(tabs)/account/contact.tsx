import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import type { ContactPoint, ContactPointKind } from "@app/contracts";
import {
  Card,
  Divider,
  EmptyState,
  GreenHeader,
  IconTile,
  PressableScale,
  Skeleton,
  Text,
} from "@/components/ui";
import {
  ArrowLeft,
  ClockIcon,
  MailIcon,
  MapPinIcon,
  PhoneCallIcon,
  WhatsAppIcon,
} from "@/components/icons";
import { contactAction, openContact } from "@/lib/contact/open-contact";
import { useAcmeContact } from "@/lib/data/queries";
import { colors, gradients, radii, scrollBottomInset, space } from "@/theme";

const KIND_ICON: Record<ContactPointKind, typeof PhoneCallIcon> = {
  phone: PhoneCallIcon,
  whatsapp: WhatsAppIcon,
  email: MailIcon,
};

/**
 * Contact Acme.
 *
 * Every way to reach Acme, in the order and with the labels an Administrator
 * set on the admin panel's Contact details page (decision log, 11 Dec 2026).
 * Read each time the screen opens, so a changed number needs no app update.
 * When that read fails it shows the last details the phone received, because
 * this is where the app sends a client when it cannot help them.
 *
 * A number or address hands off to the phone: the dialler, a WhatsApp chat
 * (wa.me, empty, D4) or a new email. Working hours and the office are plain
 * rows, because tapping an opening time promises something that does not
 * happen.
 */
export default function Contact() {
  const insets = useSafeAreaInsets();
  const contact = useAcmeContact();
  const data = contact.data;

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

      {contact.isPending || !data ? (
        <ContactSkeleton />
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.body,
            { paddingBottom: scrollBottomInset(insets.bottom) },
          ]}
        >
          {contact.isOutOfDate ? (
            <OutOfDateNote
              retrying={contact.isRefetching}
              onRetry={() => void contact.refetch()}
            />
          ) : null}

          {data.heading ? (
            <LinearGradient {...gradients.greenCta} style={styles.hero}>
              <Text variant="cardTitle" color={colors.card}>
                {data.heading}
              </Text>
              {data.subheading ? (
                <Text variant="micro" color={colors.onGreenBody}>
                  {data.subheading}
                </Text>
              ) : null}
            </LinearGradient>
          ) : null}

          {data.points.length === 0 && !data.hours && !data.office ? (
            <EmptyState
              title="No contact details yet."
              body="Your account manager can tell you how to reach Acme."
            />
          ) : (
            <Card style={styles.list}>
              {data.points.map((point, index) => (
                <View key={`${point.kind}-${point.value}-${index}`}>
                  {index > 0 ? <Divider /> : null}
                  <PointRow point={point} />
                </View>
              ))}
              {data.hours ? (
                <>
                  {data.points.length > 0 ? <Divider /> : null}
                  <Row
                    icon={<ClockIcon size={15} color={colors.green} />}
                    label="Working hours"
                    value={data.hours}
                  />
                </>
              ) : null}
              {data.office ? (
                <>
                  {data.points.length > 0 || data.hours ? <Divider /> : null}
                  <Row
                    icon={<MapPinIcon size={15} color={colors.green} />}
                    label="Office"
                    value={data.office}
                  />
                </>
              ) : null}
            </Card>
          )}
        </ScrollView>
      )}
    </View>
  );
}

/**
 * Said when the latest details did not load and older ones are shown. Quiet,
 * because the numbers below still work: Acme rarely changes them, and a client
 * who came here because the app is down needs those, not an error screen.
 */
function OutOfDateNote({
  retrying,
  onRetry,
}: {
  retrying: boolean;
  onRetry: () => void;
}) {
  return (
    <View style={styles.note}>
      <Text variant="micro" color={colors.warn} style={styles.noteText}>
        {"Couldn't check for changes, so these may be out of date."}
      </Text>
      <PressableScale
        onPress={onRetry}
        disabled={retrying}
        accessibilityRole="button"
        accessibilityLabel="Check again for Acme's latest contact details"
        hitSlop={8}
      >
        <Text variant="metaStrong" color={colors.green}>
          {retrying ? "Checking" : "Try again"}
        </Text>
      </PressableScale>
    </View>
  );
}

function PointRow({ point }: { point: ContactPoint }) {
  const Icon = KIND_ICON[point.kind];

  return (
    <PressableScale
      onPress={() => void openContact(point)}
      accessibilityRole="link"
      accessibilityLabel={`${contactAction(point)}, ${point.value}`}
    >
      <Row
        icon={<Icon size={15} color={colors.green} />}
        label={point.label}
        value={point.value}
      />
    </PressableScale>
  );
}

function Row({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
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
}

/** The screen's own shape in grey while the details load. */
function ContactSkeleton() {
  return (
    <View style={styles.body}>
      <Skeleton height={62} radius={radii.panel} />
      <Card style={styles.list}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.row}>
            <Skeleton width={34} height={34} radius={radii.icon} />
            <View style={styles.skeletonText}>
              <Skeleton width="34%" height={9} />
              <Skeleton width="62%" />
            </View>
          </View>
        ))}
      </Card>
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
  skeletonText: { flex: 1, gap: space.xs },
  note: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    backgroundColor: colors.tint.warn,
    borderRadius: radii.panel,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
  },
  noteText: { flex: 1 },
});
