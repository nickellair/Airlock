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
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.example.airlock",
  },
  android: {
    package: "com.example.airlock",
    adaptiveIcon: {
      backgroundColor: "#E6F4FE",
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
