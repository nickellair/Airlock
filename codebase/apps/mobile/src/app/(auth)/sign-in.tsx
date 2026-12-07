import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { emailSchema } from "@app/contracts";
import { GoldButton, Text, TextField } from "@/components/ui";
import { colors, gradients, radii, space } from "@/theme";
import { useScreenState } from "@/lib/use-screen-state";
import { usesApi } from "@/lib/config";
import { auth, ApiError } from "@/lib/auth/auth-client";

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
  const [email, setEmail] = useState(state === "default" ? "" : "chef@restaurant");

  /**
   * Asking for the code.
   *
   * Which adapter answers is decided in src/lib/auth/auth-client.ts, so this
   * screen reads the same under the demo and against the real API. The
   * designed states still drive the UI alongside the mutation, which is what
   * keeps /sign-in?state=sending reviewable without a server.
   */
  // Set by useEndSession when the server ended the session, so arriving here
  // unasked comes with the reason rather than looking like a crash.
  const { ended } = useLocalSearchParams<{ ended?: string }>();

  const sendCode = useMutation({
    mutationFn: () => auth.requestCode(email),
    onSuccess: () => router.push({ pathname: "/verify", params: { email } }),
  });

  const sending = state === "sending" || sendCode.isPending;
  const canSend = emailSchema.safeParse(email).success;

  // The API writes its own human-facing copy and this screen shows it rather
  // than restating it. See failureFrom() in the auth client.
  const failure = sendCode.error instanceof ApiError ? sendCode.error.message : null;
  const invalid = state === "invalid-email";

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
          <Text variant="body" color={colors.onGreenBody} style={styles.lead}>
            Sign in with your work email
          </Text>

          {ended === "1" ? (
            <Text variant="body" color={colors.goldSoft} style={styles.notice}>
              Your session has ended. Sign in again.
            </Text>
          ) : null}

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

            {invalid || failure ? (
              <Text variant="meta" color={colors.goldSoft}>
                {failure ?? "That doesn't look like an email address."}
              </Text>
            ) : null}

            <GoldButton
              label={sending ? "Sending…" : "Send code"}
              disabled={sending || !canSend}
              disabledLabel={sending ? "Sending…" : "Send code"}
              onPress={() => sendCode.mutate()}
            />

            <Text variant="micro" color={colors.onGreenBody} style={styles.centre}>
              Accounts are created by Acme. Contact your account manager.
            </Text>
          </View>
        </ScrollView>

        {/* The one place the app says out loud which build this is.
            config.ts falls back to demo mode silently when the build-time
            variables are missing, by design, so the demo still works when
            nobody set anything. The cost is that a UAT build meant for the
            API is indistinguishable from a working one: it signs in on any
            six digits, shows a full catalogue and accepts an order, and none
            of it leaves the phone. Saying so here costs a line of fine print
            and removes the only failure in this app that looks like success.

            Quaternary by visual-hierarchy: it sits in the footer tier with
            the existing line, below the one primary action, in the gold the
            screen already uses for labels so it is findable without
            competing. */}
        {!usesApi ? (
          <Text variant="micro" color={colors.goldSoft} style={styles.centre}>
            Demo build · data is bundled, orders are not sent
          </Text>
        ) : null}

        <Text variant="micro" color={colors.onGreenFooter} style={styles.footer}>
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
  notice: { marginTop: space.md, textAlign: "center" },
  form: { alignSelf: "stretch", gap: space.md, marginTop: space.xl },
  centre: { textAlign: "center" },
  footer: { textAlign: "center", paddingBottom: space.xl },
});
