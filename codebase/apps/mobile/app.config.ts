import type { ExpoConfig } from "expo/config";

// React Native has no runtime environment: anything the bundle needs is baked
// in at build time. That makes a mobile binary an environment-specific
// artifact — one build per environment, declared as a profile in eas.json.
// This is a deliberate, documented departure from 12-factor's
// one-build-many-releases. Never put a secret here; a bundle is public.
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";

const config: ExpoConfig = {
  name: "airlock",
  slug: "airlock",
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
    // Light status bar content from the first native frame. In SDK 57 this
    // plugin replaces the old top-level androidStatusBar key, and
    // StatusBarProps itself has no backgroundColor/translucent any more.
    ["expo-status-bar", { style: "light" }],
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
  },
  web: {
    favicon: "./assets/favicon.png",
  },
  extra: {
    apiUrl,
  },
};

export default config;
