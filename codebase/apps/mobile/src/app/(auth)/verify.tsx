import { useEffect, useState } from "react";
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
import { CODE_RESEND_SECONDS } from "@app/contracts";
import { CodeInput, PressableScale, Text } from "@/components/ui";
import { colors, gradients, space } from "@/theme";
import { useScreenState } from "@/lib/use-screen-state";
import { auth, AuthError } from "@/lib/auth/auth-client";

const STATES = ["default", "resend-ready", "wrong", "locked", "expired"] as const;

/**
 * Sign in, step 2: the six-digit code.
 *
 * All the numbers come from @app/contracts/auth, not from literals here:
 * CODE_RESEND_SECONDS (30) drives the countdown, and the lockout copy follows
 * CODE_MAX_ATTEMPTS (5). The API and this screen cannot drift.
 *
 * Which adapter checks the code is decided in src/lib/auth/auth-client.ts.
 * Under the demo any six digits are accepted without a network call; against
 * the API the code is verified for real and the session token is written to
 * secure storage. This screen is the same either way.
 */
export default function Verify() {
  const state = useScreenState(STATES, "default");
  const { email } = useLocalSearchParams<{ email?: string }>();

  const seeded: Record<(typeof STATES)[number], string> = {
    default: "",
    "resend-ready": "",
    wrong: "129",
    locked: "129481",
    expired: "",
  };

  const [code, setCode] = useState(seeded[state]);
  const [secondsLeft, setSecondsLeft] = useState(
    state === "resend-ready" || state === "locked" ? 0 : CODE_RESEND_SECONDS,
  );

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const {
    mutate: submitCode,
    isPending,
    error,
  } = useMutation({
    mutationFn: (entered: string) => auth.verifyCode(email ?? "", entered),
    onSuccess: () => router.replace("/shop"),
  });

  const resend = useMutation({
    mutationFn: () => auth.requestCode(email ?? ""),
  });

  // "Signs in automatically on the 6th digit." `submitCode` is referentially
  // stable, so this fires when the code changes and not when the request
  // settles: a rejected code leaves `code` at six digits, and depending on
  // the pending flag here would resubmit it forever.
  useEffect(() => {
    if (code.length === 6 && state === "default") submitCode(code);
  }, [code, state, submitCode]);

  /**
   * What went wrong, preferring the API's own words.
   *
   * The API answers every failure with the code `unauthenticated` and varies
   * only `message`, and those strings are already this screen's copy: its
   * SAYS.wrongCode is "That code isn't right. Try again." Showing the
   * response means the two cannot drift. The designed states below still
   * stand in when there is no server to answer.
   */
  const failure = error instanceof AuthError ? error.message : null;

  const message: string | null =
    failure ??
    (state === "wrong"
      ? "That code isn't right. Try again."
      : state === "locked"
        ? "Please request a new code."
        : state === "expired"
          ? "This code has expired. We've sent you a new one."
          : null);

  const canResend = secondsLeft <= 0 && !isPending;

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
          <Text variant="display" color={colors.card}>
            Check your email
          </Text>
          <Text variant="body" color={colors.onGreenBody} style={styles.lead}>
            We sent a 6-digit code to{" "}
            <Text variant="bodyStrong" color={colors.card}>
              {email ?? "chef@restaurant.example"}
            </Text>
          </Text>

          <View style={styles.codeBlock}>
            <CodeInput
              value={code}
              onChangeText={setCode}
              invalid={state === "wrong" || state === "locked" || failure !== null}
              editable={state !== "locked" && !isPending}
              autoFocus={state === "default"}
            />
          </View>

          {message ? (
            <Text
              variant="metaStrong"
              color={state === "expired" ? colors.goldSoft : colors.danger}
              style={styles.centre}
            >
              {message}
            </Text>
          ) : null}

          <View style={styles.links}>
            <PressableScale
              disabled={!canResend}
              accessibilityRole="button"
              onPress={() => {
                setSecondsLeft(CODE_RESEND_SECONDS);
                resend.mutate();
              }}
            >
              <Text
                variant="metaStrong"
                color={canResend ? colors.goldSoft : colors.onGreenFooter}
              >
                {canResend ? "Resend code" : `Resend code in ${secondsLeft}s`}
              </Text>
            </PressableScale>

            <Text variant="meta" color={colors.onGreenFooter}>
              ·
            </Text>

            <PressableScale accessibilityRole="button" onPress={() => router.back()}>
              <Text variant="metaStrong" color={colors.goldSoft}>
                Use a different email
              </Text>
            </PressableScale>
          </View>
        </ScrollView>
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
  lead: { marginTop: 6, textAlign: "center" },
  codeBlock: { marginTop: space.xl, marginBottom: space.md },
  centre: { textAlign: "center" },
  links: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    marginTop: space.xl,
  },
});
