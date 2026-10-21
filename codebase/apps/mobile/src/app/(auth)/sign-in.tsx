import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { emailSchema } from "@app/contracts";
import { GoldButton, Text, TextField } from "@/components/ui";
import { colors, gradients, radii, space } from "@/theme";
import { useScreenState } from "@/lib/use-screen-state";

const STATES = ["default", "invalid-email", "sending"] as const;

/**
 * Sign in, step 1: the work email.
 *
 * The approved prototype's Login.tsx is a DEMO screen — it picks between two
 * sample clients and takes a password. wiki/product/03-customer-app.md
 * overrides it explicitly: "The real app signs in with email + code." So only
 * the chrome is ported here (gradient, gold mark, field treatment, footer);
 * the client picker and password field are gone.
 *
 * There is deliberately no sign-up affordance anywhere: "Accounts are created
 * by Acme" and golden rule 1 is "Invite only. Nobody can sign up."
 */
export default function SignIn() {
  const state = useScreenState(STATES, "default");
  const [email, setEmail] = useState(
    state === "default" ? "" : "chef@restaurant",
  );

  const invalid = state === "invalid-email";
  const sending = state === "sending";
  const canSend = emailSchema.safeParse(email).success;

  return (
    <LinearGradient {...gradients.signIn} style={styles.fill}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.mark}>
            <LinearGradient {...gradients.goldCta} style={styles.markFill}>
              <Text variant="cardTitle" color={colors.onGold}>
                Acme
              </Text>
            </LinearGradient>
          </View>

          <Text variant="display" color={colors.card}>
            Welcome back
          </Text>
          <Text
            variant="body"
            color={colors.onGreenBody}
            style={styles.lead}
          >
            Sign in with your work email
          </Text>

          <View style={styles.form}>
            <TextField
              label="Work email"
              onDark
              value={email}
              onChangeText={setEmail}
              placeholder="chef@restaurant.example"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="go"
              editable={!sending}
            />

            {invalid ? (
              <Text variant="meta" color={colors.goldSoft}>
                That doesn&apos;t look like an email address.
              </Text>
            ) : null}

            <GoldButton
              label={sending ? "Sending…" : "Send code"}
              disabled={sending || !canSend}
              disabledLabel={sending ? "Sending…" : "Send code"}
              onPress={() =>
                router.push({
                  pathname: "/verify",
                  params: { email },
                })
              }
            />

            <Text
              variant="micro"
              color={colors.onGreenBody}
              style={styles.centre}
            >
              Accounts are created by Acme. Contact your account manager.
            </Text>
          </View>
        </ScrollView>

        <Text
          variant="micro"
          color={colors.onGreenFooter}
          style={styles.footer}
        >
          Acme Foods · Dubai, UAE · Closed B2B system
        </Text>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: space.xl,
  },
  mark: { marginBottom: space.xl },
  markFill: {
    width: 64,
    height: 64,
    borderRadius: radii.tile,
    alignItems: "center",
    justifyContent: "center",
  },
  lead: { marginTop: 6 },
  form: { alignSelf: "stretch", gap: space.md, marginTop: space.xl },
  centre: { textAlign: "center" },
  footer: { textAlign: "center", paddingBottom: space.xl },
});
