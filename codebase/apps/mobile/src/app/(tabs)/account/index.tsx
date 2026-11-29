import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Card, GreenHeader, IconTile, PressableScale, Text } from "@/components/ui";
import {
  ChevronRight,
  LogOutIcon,
  MapPinIcon,
  OrdersIcon,
  PhoneCallIcon,
} from "@/components/icons";
import { AssistantButton } from "@/components/domain/assistant";
import { useAddresses, useProfile, useSessionClient } from "@/lib/data/queries";
import { auth } from "@/lib/auth/auth-client";
import { useAssistant } from "@/lib/assistant/assistant-context";
import { useCart } from "@/lib/cart/cart-context";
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
  const queryClient = useQueryClient();
  const assistant = useAssistant();
  const cart = useCart();
  const insets = useSafeAreaInsets();

  /**
   * Signing out has to clear everything the session left on the device.
   *
   * This used to navigate and nothing else, which left the bearer token in
   * secure storage, the session alive on the server, and every answered query
   * in the cache. The next client to sign in on the device would have seen
   * the previous one's catalogue until each query happened to refetch.
   */
  const signOut = () =>
    Alert.alert("Sign out?", "You'll need a new code emailed to you to sign back in.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              await auth.signOut();
            } finally {
              // Whatever happened on the wire, this device ends up at sign-in
              // with nothing cached from the session that just ended.
              queryClient.clear();
              // The conversation is the session's too, and a reply still on
              // its way must not land in the next client's chat.
              assistant.reset();
              // So is the cart. Its lines carry this client's prices and
              // range, and the assistant fills it, so the next client must
              // not start with them. Cleared after the reset, so a proposal
              // still on its way cannot refill it.
              cart.clear();
              router.replace("/sign-in");
            }
          })();
        },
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
          D7). The credit limit is the one figure on this screen, so it is the
          one thing set in the serif, and its disclaimer sits directly under
          it in the same muted voice as every other explanatory line here: it
          is information about how Acme works, not a warning about this client.
          Nothing in the app enforces the limit; Acme does.
        */}
        {profile ? (
          <Card style={styles.terms}>
            <Text variant="label" color={colors.muted}>
              Your account
            </Text>

            <View style={styles.term}>
              <Text variant="micro" color={colors.muted}>
                Credit limit
              </Text>
              <Text variant="cardTitle">
                {profile.creditLimitFils === null
                  ? "Not set"
                  : formatAed(profile.creditLimitFils)}
              </Text>
            </View>
            <Text variant="micro" color={colors.muted}>
              Over-limit and past-due accounts won&apos;t be processed.
            </Text>

            {profile.paymentTerms ? (
              <View style={styles.term}>
                <Text variant="micro" color={colors.muted}>
                  Payment terms
                </Text>
                <Text variant="bodyStrong">{profile.paymentTerms}</Text>
              </View>
            ) : null}

            {profile.accountManagerName ? (
              <View style={styles.term}>
                <Text variant="micro" color={colors.muted}>
                  Account manager
                </Text>
                <Text variant="bodyStrong">{profile.accountManagerName}</Text>
              </View>
            ) : null}
          </Card>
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
  terms: { gap: space.sm },
  term: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.md,
  },
  signOut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    padding: space.md,
  },
  dev: { padding: space.sm, alignItems: "center" },
});
