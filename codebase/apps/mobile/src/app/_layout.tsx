import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import { FONT_MAP } from "@/lib/fonts";
import { colors } from "@/theme";
import { ToastHost } from "@/components/ui";

// Module scope, before the component renders: the native splash must stay up
// until the fonts resolve, or the first frame shows Playfair as a system
// serif and then snaps.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 400, fade: true });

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
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {/* Every header is green and both full-screen treatments are dark, so
          the status bar is light everywhere and no screen overrides it.
          Note StatusBarProps has no backgroundColor/translucent (RN 0.88
          removed them from StatusBar outright) —
          the android bar is configured by the expo-status-bar config plugin. */}
      <StatusBar style="light" />
      <ToastHost>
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
          <Stack.Screen name="address" options={{ animation: "slide_from_right" }} />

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
        </Stack>
      </ToastHost>
    </SafeAreaProvider>
  );
}
