import { Alert, ScrollView, StyleSheet, View } from "react-native";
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
import { ACCOUNT_MANAGER, CLIENT } from "@/lib/data";
import { useAddresses } from "@/lib/data/queries";
import { colors, gradients, radii, scrollBottomInset, space } from "@/theme";
import { initial } from "@/lib/format";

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
  const insets = useSafeAreaInsets();

  const signOut = () =>
    Alert.alert("Sign out?", "You'll need a new code emailed to you to sign back in.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: () => router.replace("/sign-in"),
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
              {initial(CLIENT.name)}
            </Text>
          </IconTile>

          <View style={styles.profileText}>
            <Text variant="cardTitle" color={colors.card} numberOfLines={1}>
              {CLIENT.name}
            </Text>
            <Text variant="micro" color={colors.goldSoft}>
              {CLIENT.code}
            </Text>
            <Text variant="micro" color={colors.onGreenBody} numberOfLines={1}>
              {CLIENT.email}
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

        <View style={styles.manager}>
          <Text variant="label" color={colors.muted}>
            Your account manager
          </Text>
          <Text variant="bodyStrong">{ACCOUNT_MANAGER}</Text>
          <Text variant="micro" color={colors.muted}>
            Payment terms · {CLIENT.paymentTerms}
          </Text>
        </View>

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
  manager: { gap: 2 },
  signOut: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    padding: space.md,
  },
  dev: { padding: space.sm, alignItems: "center" },
});
