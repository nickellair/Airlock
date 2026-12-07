import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Card, Divider, GreenHeader, IconTile, PressableScale, Text } from "@/components/ui";
import {
  ChevronRight,
  LogOutIcon,
  MapPinIcon,
  OrdersIcon,
  PhoneCallIcon,
} from "@/components/icons";
import { AssistantButton } from "@/components/domain/assistant";
import { useAddresses, useProfile, useSessionClient } from "@/lib/data/queries";
import { useEndSession } from "@/lib/auth/use-end-session";
import { colors, gradients, radii, scrollBottomInset, space } from "@/theme";
import { formatAed, initial } from "@/lib/format";

/**
 * Account.
 *
 * The profile card carries the client CODE as well as the name and email —
 * the prototype omits it, and the spec asks for it, because the code is what a
 * client quotes to Acme on the phone.
 *
 * Sign out confirms rather than offering an undo: it is not a reversible
 * edit, and the next sign-in needs a fresh emailed code, which is worth
 * saying before it happens rather than after.
 */
export default function Account() {
  const { data: addresses = [] } = useAddresses();
  const { data: client } = useSessionClient();
  const { data: profile } = useProfile();
  const endSession = useEndSession();
  const insets = useSafeAreaInsets();

  /** The cleanup itself lives in useEndSession, shared with an expired session. */
  const signOut = () =>
    Alert.alert("Sign out?", "You'll need a new code emailed to you to sign back in.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => void endSession(),
      },
    ]);

  return (
    <View style={styles.screen}>
      <GreenAccountHeader />

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: scrollBottomInset(insets.bottom) },
        ]}
      >
        <LinearGradient {...gradients.greenCta} style={styles.profile}>
          <IconTile size={44} background={colors.gold} radius={radii.tile}>
            <Text variant="cardTitle" color={colors.onGold}>
              {initial(client?.name ?? "")}
            </Text>
          </IconTile>

          <View style={styles.profileText}>
            <Text variant="cardTitle" color={colors.card} numberOfLines={1}>
              {client?.name ?? "Your account"}
            </Text>
            <Text variant="micro" color={colors.goldSoft}>
              {client?.code ?? ""}
            </Text>
            <Text variant="micro" color={colors.onGreenBody} numberOfLines={1}>
              {client?.email ?? ""}
            </Text>
          </View>
        </LinearGradient>

        <Card style={styles.menu}>
          <Row
            icon={<MapPinIcon size={15} color={colors.green} />}
            label="Delivery addresses"
            detail={`${addresses.length}`}
            onPress={() => router.push("/account/addresses")}
          />
          <Row
            icon={<OrdersIcon size={15} color={colors.green} />}
            label="Order history"
            onPress={() => router.push("/orders")}
          />
          <Row
            icon={<PhoneCallIcon size={15} color={colors.green} />}
            label="Contact Acme"
            onPress={() => router.push("/account/contact")}
          />
        </Card>

        {/*
          The client's terms, from GET /me/profile (decision log, 27 Nov 2026
          D7). Three facts of equal standing, so one row style for all three,
          the same label and value pair as the order summary. The note covers
          the whole account (limit and payment terms alike), so it closes the
          card under a hairline rather than sitting beside one row. It is
          information about how Acme works, not a warning about this client:
          nothing in the app enforces the limit; Acme does.
        */}
        {profile ? (
          <View>
            <Text variant="label" color={colors.muted} style={styles.sectionLabel}>
              Your account
            </Text>
            <Card style={styles.terms}>
              <Term
                label="Credit limit"
                value={
                  profile.creditLimitFils === null
                    ? null
                    : formatAed(profile.creditLimitFils)
                }
              />
              {profile.paymentTerms ? (
                <Term label="Payment terms" value={profile.paymentTerms} />
              ) : null}
              {profile.accountManagerName ? (
                <Term label="Account manager" value={profile.accountManagerName} />
              ) : null}

              <Divider style={styles.rule} />
              <Text variant="meta" color={colors.muted}>
                Orders from accounts that are over their limit or past due
                won&apos;t be processed.
              </Text>
            </Card>
          </View>
        ) : null}

        <PressableScale
          onPress={signOut}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <Card style={styles.signOut}>
            <LogOutIcon size={15} color={colors.danger} />
            <Text variant="bodyStrong" color={colors.danger}>
              Sign out
            </Text>
          </Card>
        </PressableScale>

        {__DEV__ ? (
          <PressableScale
            onPress={() => router.push("/dev")}
            accessibilityRole="button"
            accessibilityLabel="Developer states index"
          >
            <Card style={styles.dev}>
              <Text variant="micro" color={colors.muted}>
                Developer · screen states
              </Text>
            </Card>
          </PressableScale>
        ) : null}
      </ScrollView>
    </View>
  );
}

function GreenAccountHeader() {
  return (
    <GreenHeader>
      <View style={styles.headerTop}>
        <View style={styles.headerText}>
          <Text variant="micro" color={colors.onGreenMuted}>
            Account
          </Text>
          <Text variant="headerTitle" color={colors.card}>
            My Profile
          </Text>
        </View>
        <AssistantButton />
      </View>
    </GreenHeader>
  );
}

/** A null value reads "Not set" in the muted voice, not as a missing row. */
function Term({ label, value }: { label: string; value: string | null }) {
  return (
    <View style={styles.term}>
      <Text variant="body" color={colors.muted}>
        {label}
      </Text>
      <Text
        variant="bodyStrong"
        color={value === null ? colors.muted : undefined}
        style={styles.termValue}
      >
        {value ?? "Not set"}
      </Text>
    </View>
  );
}

function Row({
  icon,
  label,
  detail,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  detail?: string;
  onPress?: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.row}
    >
      <IconTile>{icon}</IconTile>
      <Text variant="bodyStrong" style={styles.rowLabel}>
        {label}
      </Text>
      {detail ? (
        <Text variant="micro" color={colors.muted}>
          {detail}
        </Text>
      ) : null}
      <ChevronRight size={17} color={colors.muted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  headerTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
  headerText: { flex: 1, minWidth: 0 },
  body: { padding: space.screen, gap: space.lg },
  profile: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderRadius: radii.panel,
    padding: space.screen,
  },
  profileText: { flex: 1, minWidth: 0, gap: 1 },
  menu: { padding: 0 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
  },
  rowLabel: { flex: 1 },
  sectionLabel: { marginBottom: space.sm },
  terms: { padding: space.screen, gap: space.sm },
  term: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.md,
  },
  termValue: { flexShrink: 1, textAlign: "right" },
  rule: { marginVertical: space.xs },
  signOut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    padding: space.md,
  },
  dev: { padding: space.sm, alignItems: "center" },
});
