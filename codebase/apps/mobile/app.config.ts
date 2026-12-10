import type { ExpoConfig } from "expo/config";

// React Native has no runtime environment: anything the bundle needs is baked
// in at build time. That makes a mobile binary an environment-specific
// artifact — one build per environment, declared as a profile in eas.json.
// This is a deliberate, documented departure from 12-factor's
// one-build-many-releases. Never put a secret here; a bundle is public.
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";

// "dev" (the default) signs in with any six digits and never calls the API,
// which is what the demo runs on. "api" uses the real endpoints. See
// src/lib/config.ts for why the safe default is the offline one.
const authMode = process.env.EXPO_PUBLIC_AUTH_MODE ?? "dev";

/**
 * Firebase's config for Android push. Not committed: EAS supplies it as a
 * file environment variable, GOOGLE_SERVICES_JSON, which arrives as a path.
 * For a local build, point the same variable at a copy on disk. Without it
 * the app builds and runs, and Android simply cannot obtain a push token.
 */
const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;

/**
 * Which of Apple's push environments an iOS build talks to. Only a
 * development build, signed for development, uses the sandbox; the UAT build
 * is signed ad hoc and production builds for the App Store, and both use the
 * production service.
 */
const apnsMode =
  process.env.EAS_BUILD_PROFILE === "development" ? "development" : "production";

/**
 * The EAS project this app belongs to, @acmefoods/airlock.
 *
 * Builds are linked to it and updates are fetched from it, so both read this
 * one value. Keep it. The Android keystore belongs to the project, not to the
 * app, so building against a different id produces a differently signed APK
 * and testers cannot upgrade in place over the one they have.
 */
const easProjectId = "00000000-0000-0000-0000-000000000000";

const config: ExpoConfig = {
  name: "airlock",
  slug: "airlock",
  owner: "acmefoods",
  version: "0.1.0",
  // Expo Router needs a scheme to resolve deep links.
  scheme: "airlock",
  orientation: "portrait",
  icon: "./assets/icon.png",
  // One approved design, and it is light: cream surfaces, white cards, green
  // headers. The dark treatment on Splash and Sign in is part of that design,
  // not a theme. "automatic" would let an OS dark setting wash it out, so the
  // app opts out. The three themes in wiki/product/06-look-and-feel.md are
  // Admin Panel themes.
  userInterfaceStyle: "light",
  plugins: [
    "expo-router",
    [
      "expo-splash-screen",
      {
        // The top stop of the Splash route's gradient, so the native -> JS
        // handoff is invisible. No image until branded artwork exists.
        backgroundColor: "#072318",
        resizeMode: "contain",
      },
    ],
    // Light status bar content from the first native frame. This plugin
    // replaces the old top-level androidStatusBar key, and StatusBarProps
    // itself has no backgroundColor/translucent (RN 0.88 removed them).
    ["expo-status-bar", { style: "light" }],
    // SDK 58 expects these registered: `expo install --check` fails
    // without them. Bare strings on purpose: fonts are still loaded at
    // runtime by useFonts() so the app keeps working in Expo Go, and
    // expo-image and expo-secure-store need no build-time options.
    "expo-font",
    "expo-image",
    "expo-secure-store",
    // Order push notifications on both platforms: the iOS push entitlement
    // and the Android notification colour. See src/lib/notifications.ts.
    [
      "expo-notifications",
      {
        color: "#0B3D2E",
        defaultChannel: "orders",
        mode: apnsMode,
      },
    ],
  ],
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.example.airlock",
  },
  android: {
    package: "com.example.airlock",
    adaptiveIcon: {
      // Acme green. The create-expo-app default was #E6F4FE, an off-brand blue.
      // The icon artwork itself is still a placeholder — branding it is a
      // separate asset task.
      backgroundColor: "#0B3D2E",
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
    },
    predictiveBackGestureEnabled: false,
    ...(googleServicesFile ? { googleServicesFile } : {}),
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  extra: {
    apiUrl,
    authMode,
    /**
     * Which EAS project a build belongs to: @acmefoods/airlock.
     *
     * Written by hand because `eas init` cannot edit a dynamic config. This
     * file is a module rather than JSON, so the command links the project on
     * the server and then fails with nowhere to put the id, which reads like
     * the link failed. It did not; only the write did.
     */
    eas: {
      projectId: easProjectId,
    },
  },
  updates: {
    url: `https://u.expo.dev/${easProjectId}`,
  },
  /**
   * An update reaches every build with the same `version`. That is safe only
   * while updates change JavaScript and nothing native: the app adds no native
   * modules of its own. If one is ever added, raise `version` in the same
   * change, or an update built from it would reach installs without the module
   * and crash them on launch.
   */
  runtimeVersion: {
    policy: "appVersion",
  },
};

export default config;
