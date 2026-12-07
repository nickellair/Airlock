import { useEffect } from "react";
import { AppState } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { CartProvider } from "@/lib/cart/cart-context";
import { AssistantProvider } from "@/lib/assistant/assistant-context";
import { ApiError } from "@/lib/api/failure";
import { FONT_MAP } from "@/lib/fonts";
import { colors } from "@/theme";
import { ToastHost } from "@/components/ui";
import { SessionEndedWatcher } from "@/lib/auth/session-ended-watcher";

// Module scope, before the component renders: the native splash must stay up
// until the fonts resolve, or the first frame shows Playfair as a system
// serif and then snaps.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 400, fade: true });

/**
 * One cache for the app, built at module scope.
 *
 * A QueryClient constructed during render is a brand new cache on every
 * render, which does not fail loudly: it just means nothing is ever cached
 * and every screen refetches. Same class of mistake as calling
 * createAnimatedComponent in a render, and same fix.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      /**
       * Retry reachability, never a refusal.
       *
       * A phone drops its connection constantly, so two quiet retries absorb
       * most of that before a screen shows its offline state. A 4xx is the
       * opposite case: a rejected token does not become valid on the third
       * attempt, and retrying one turned a single 401 into three requests.
       */
      retry: (failureCount, error) =>
        error instanceof ApiError && error.code !== "offline"
          ? false
          : failureCount < 2,
      staleTime: 30_000,
    },
  },
});

/**
 * Coming back to the app counts as focus.
 *
 * React Query's refetch-on-focus listens for a browser window's focus, which
 * React Native does not have, so until this it never fired and a client
 * returning to the app saw whatever was cached. AppState is the native
 * equivalent. With it, every stale query refetches when the app returns to
 * the foreground, and the order queries refetch every time; see queries.ts.
 */
focusManager.setEventListener((setFocused) => {
  const subscription = AppState.addEventListener("change", (state) =>
    setFocused(state === "active"),
  );
  return () => subscription.remove();
});

export default function RootLayout() {
  const [loaded, error] = useFonts(FONT_MAP);

  useEffect(() => {
    if (loaded || error) SplashScreen.hide();
  }, [loaded, error]);

  // `!loaded && !error` — not `!loaded || !error`, which the Expo docs' own
  // remote-font example gets wrong and which returns null forever on success.
  // Rendering on `error` means a font failure degrades to the system face
  // instead of hanging the app on a blank screen.
  if (!loaded && !error) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <AssistantProvider>
          <SafeAreaProvider initialMetrics={initialWindowMetrics}>
            {/* Every header is green and both full-screen treatments are dark, so
            the status bar is light everywhere and no screen overrides it.
            Note StatusBarProps has no backgroundColor/translucent (RN 0.88
            removed them from StatusBar outright).
            The android bar is configured by the expo-status-bar config plugin. */}
            <StatusBar style="light" />
            <ToastHost>
              {/* Inside the cart and assistant providers, because ending a
                  session clears both. */}
              <SessionEndedWatcher />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.cream },
                }}
              >
                <Stack.Screen name="index" options={{ animation: "fade" }} />

                {/* Pushed, not presented as a modal: the design slides it in from
                the right and gives it its own full-bleed green header, which a
                modal's inset card would gutter at the top. */}
                <Stack.Screen
                  name="address"
                  options={{ animation: "slide_from_right" }}
                />

                {/* A full-screen takeover with no way to swipe back out: an order
                that has been placed cannot be un-placed by a gesture. */}
                <Stack.Screen
                  name="order-placed"
                  options={{
                    presentation: "fullScreenModal",
                    animation: "fade",
                    gestureEnabled: false,
                  }}
                />

                {/* The same treatment, for the same reason. Acme reducing an order
                changes what the client is paying, so it gets the one interruption
                this app allows rather than a notice they can scroll past. It is
                shown once per change per device; the order itself keeps the
                detail permanently. */}
                <Stack.Screen
                  name="revision-notice"
                  options={{
                    presentation: "fullScreenModal",
                    animation: "fade",
                    gestureEnabled: false,
                  }}
                />
                {/* The Acme Assistant. A takeover over the tabs, but one the client
                can swipe or press back out of: closing it loses nothing, because
                the conversation lives in AssistantProvider and anything it added
                is already in the cart. */}
                <Stack.Screen
                  name="assistant"
                  options={{ presentation: "fullScreenModal", animation: "fade" }}
                />
              </Stack>
            </ToastHost>
          </SafeAreaProvider>
        </AssistantProvider>
      </CartProvider>
    </QueryClientProvider>
  );
}
